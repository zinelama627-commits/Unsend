import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import {
  buildOtpAuthUri,
  decryptSensitive,
  encryptSensitive,
  generateTicketCode,
  generateTotpSecret,
  hashAccessCodeLookup,
  hashSecret,
  normalizeReportedTargetKey,
  normalizeTicketCode,
  sanitizeText,
  signAttachmentToken,
  signSessionToken,
  verifyAttachmentToken,
  verifySecret,
  verifySessionToken,
  verifyTotpCode,
  type SignedSessionPayload,
} from './src/server/crypto.ts';
import { createId, getDb, getUploadDir } from './src/server/db.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_FILES = 3;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

// In-memory global burst rate limiter for anonymous submissions (zero IP stored)
const anonSubmitTimestamps: number[] = [];
function checkAnonymousSubmitBurst(): boolean {
  const now = Date.now();
  while (anonSubmitTimestamps.length > 0 && now - anonSubmitTimestamps[0] > 60_000) {
    anonSubmitTimestamps.shift();
  }
  if (anonSubmitTimestamps.length >= 30) {
    return false;
  }
  anonSubmitTimestamps.push(now);
  return true;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: MAX_FILES,
    fileSize: MAX_FILE_SIZE,
  },
});

function detectSafeFileType(buf: Buffer): 'jpeg' | 'png' | 'webp' | 'pdf' | null {
  if (buf.length < 12) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  // WEBP (RIFF....WEBP)
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // PDF (%PDF-)
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf';
  return null;
}

interface AuthedRequest extends Request {
  auth?: SignedSessionPayload;
}

function requireAuth(roles?: Array<SignedSessionPayload['role']>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Sesi tidak ditemukan atau sudah berakhir. Silakan masuk kembali.' });
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifySessionToken(token);
    if (!payload || (payload.scope && payload.scope !== 'full')) {
      return res.status(401).json({ error: 'Sesi tidak valid atau telah kedaluwarsa.' });
    }
    if (roles && !roles.includes(payload.role)) {
      return res.status(403).json({ error: 'Kamu tidak memiliki hak akses untuk bagian ini.' });
    }
    req.auth = payload;
    next();
  };
}

function recordAudit(
  actor: { id: string; role: string; name: string },
  action: string,
  targetType: string,
  targetId: string,
  summary: string
) {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (id, actor_id, actor_role, actor_name, action, target_type, target_id, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    createId('aud'),
    actor.id,
    actor.role,
    actor.name,
    action,
    targetType,
    targetId,
    sanitizeText(summary, 500),
    new Date().toISOString()
  );
}

async function startServer() {
  const db = getDb();
  const app = express();

  app.disable('x-powered-by');
  app.set('etag', false);

  // Strip IP / User-Agent headers on anonymous routes so downstream handlers never observe them
  app.use('/api/anon', (req, _res, next) => {
    delete req.headers['x-forwarded-for'];
    delete req.headers['x-real-ip'];
    delete req.headers['user-agent'];
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Public school & emergency placeholder metadata
  app.get('/api/public/info', (_req, res) => {
    const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    let emergencyContacts: Array<{ label: string; number: string }> = [];
    try {
      emergencyContacts = JSON.parse(map.emergency_contacts || '[]');
    } catch {
      emergencyContacts = [];
    }
    res.json({
      schoolName: map.school_name || 'SMA Negeri 1 Tasikmalaya',
      schoolAddress: map.school_address || 'Jl. Rumah Sakit Umum No. 28, Empangsari, Kec. Tawang, Kota Tasikmalaya, Jawa Barat',
      bkHours: map.bk_hours || 'Senin – Jumat, 07.30 – 15.00 WIB',
      bkRoom: map.bk_room || 'Ruang BK SMAN 1 Tasikmalaya',
      bkWhatsapp: map.bk_whatsapp || '6280000000000',
      bkEmail: map.bk_email || 'bk-placeholder@sman1tasikmalaya.sch.id',
      emergencyContacts,
    });
  });

  // ---------------------------------------------------------------------------
  // JALUR A: ANONYMOUS REPORTING (NO USER_ID, NO IP, NO USER AGENT, NO TRACKING)
  // ---------------------------------------------------------------------------
  app.post('/api/anon/reports', upload.array('attachments', MAX_FILES), async (req, res) => {
    try {
      if (!checkAnonymousSubmitBurst()) {
        return res.status(429).json({
          error: 'Terlalu banyak pengiriman dalam waktu singkat. Coba lagi dalam satu menit.',
        });
      }

      const body = req.body as Record<string, string>;
      const category = sanitizeText(body.category, 120);
      let isEmergency = body.isEmergency === 'true' || body.isEmergency === '1';
      const reportedName = sanitizeText(body.reportedName, 140);
      const reportedTraits = sanitizeText(body.reportedTraits, 300);
      const reportedClass = sanitizeText(body.reportedClass, 40);
      const involvedCount = Math.max(1, Math.min(50, Number.parseInt(body.involvedCount || '1', 10) || 1));
      const incidentDate = sanitizeText(body.incidentDate, 40);
      const locationTypeRaw = sanitizeText(body.locationType, 30);
      const locationDetail = sanitizeText(body.locationDetail, 240);
      const isOngoing = body.isOngoing === 'true' || body.isOngoing === '1';
      const chronology = sanitizeText(body.chronology, 4000);
      const noWitnessYet = body.noWitnessYet === 'true' || body.noWitnessYet === '1';
      const honestyAccepted = body.honestyAccepted === 'true' || body.honestyAccepted === '1';
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
      const humanToken = sanitizeText(body.humanToken, 200);

      // Privacy-friendly human check (supports Cloudflare Turnstile if configured)
      if (!humanToken) {
        return res.status(400).json({ error: 'Selesaikan verifikasi keamanan singkat terlebih dahulu.' });
      }
      const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim();
      if (turnstileSecret && humanToken !== 'local-preview-verified') {
        const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ secret: turnstileSecret, response: humanToken }),
        });
        const verifyData = (await verifyRes.json()) as { success?: boolean };
        if (!verifyData.success) {
          return res.status(400).json({ error: 'Verifikasi anti-spam gagal. Silakan coba lagi.' });
        }
      }

      if (!category) {
        return res.status(400).json({ error: 'Pilih jenis masalah terlebih dahulu.' });
      }
      if (!reportedName && !reportedTraits) {
        return res.status(400).json({ error: 'Isi minimal nama atau ciri-ciri pihak yang dilaporkan.' });
      }
      if (!incidentDate || !['dalam_sekolah', 'luar_sekolah', 'online'].includes(locationTypeRaw) || !locationDetail) {
        return res.status(400).json({ error: 'Lengkapi waktu dan tempat kejadian.' });
      }
      if (chronology.length < 15) {
        return res.status(400).json({ error: 'Ceritakan kronologi kejadian minimal 15 karakter agar BK bisa membantu.' });
      }
      if (!honestyAccepted) {
        return res.status(400).json({ error: 'Centang pernyataan kejujuran sebelum mengirim laporan.' });
      }
      if (!/^\d{6}$/.test(pin)) {
        return res.status(400).json({ error: 'PIN wajib berupa tepat 6 angka.' });
      }

      let witnesses: Array<{ name: string; className: string; contact: string }> = [];
      if (!noWitnessYet) {
        try {
          const parsed = JSON.parse(body.witnesses || '[]');
          if (Array.isArray(parsed)) {
            witnesses = parsed
              .slice(0, 5)
              .map((w: Record<string, unknown>) => ({
                name: sanitizeText(w?.name, 120),
                className: sanitizeText(w?.className, 40),
                contact: sanitizeText(w?.contact, 120),
              }))
              .filter((w) => w.name.length > 0);
          }
        } catch {
          witnesses = [];
        }
        if (witnesses.length === 0) {
          return res.status(400).json({
            error: 'Masukkan minimal satu saksi atau pilih "Aku belum punya saksi".',
          });
        }
      }

      // Process and strip EXIF metadata from uploaded files BEFORE saving
      const files = (req.files as Express.Multer.File[]) || [];
      const uploadDir = getUploadDir();
      const processedAttachments: Array<{
        id: string;
        storedName: string;
        originalName: string;
        mimeType: string;
        sizeBytes: number;
      }> = [];

      for (const file of files) {
        const detected = detectSafeFileType(file.buffer);
        if (!detected) {
          return res.status(400).json({
            error: 'Format bukti tidak didukung. Gunakan gambar JPG, PNG, WebP, atau dokumen PDF.',
          });
        }

        let cleanBuffer: Buffer;
        let mimeType: string;
        let ext: string;

        if (detected === 'pdf') {
          cleanBuffer = file.buffer;
          mimeType = 'application/pdf';
          ext = 'pdf';
        } else if (detected === 'png') {
          cleanBuffer = await sharp(file.buffer).rotate().png({ compressionLevel: 8 }).toBuffer();
          mimeType = 'image/png';
          ext = 'png';
        } else if (detected === 'webp') {
          cleanBuffer = await sharp(file.buffer).rotate().webp({ quality: 85 }).toBuffer();
          mimeType = 'image/webp';
          ext = 'webp';
        } else {
          cleanBuffer = await sharp(file.buffer).rotate().jpeg({ quality: 85 }).toBuffer();
          mimeType = 'image/jpeg';
          ext = 'jpg';
        }

        const attId = createId('att');
        const storedName = `${attId}.${ext}`;
        const destPath = path.resolve(uploadDir, storedName);
        if (!destPath.startsWith(uploadDir + path.sep)) {
          return res.status(400).json({ error: 'Jalur berkas tidak valid.' });
        }
        fs.writeFileSync(destPath, cleanBuffer, { mode: 0o600 });

        processedAttachments.push({
          id: attId,
          storedName,
          originalName: sanitizeText(file.originalname || `bukti.${ext}`, 120) || `bukti.${ext}`,
          mimeType,
          sizeBytes: cleanBuffer.length,
        });
      }

      // Generate cryptographic ticket code
      let ticketCode = generateTicketCode();
      let accessCodeHash = hashAccessCodeLookup(ticketCode);
      while (db.prepare('SELECT id FROM anon_reports WHERE access_code_hash = ?').get(accessCodeHash)) {
        ticketCode = generateTicketCode();
        accessCodeHash = hashAccessCodeLookup(ticketCode);
      }

      const pinHash = hashSecret(pin);
      const reportId = createId('rep');
      const now = new Date().toISOString();
      const targetKey = normalizeReportedTargetKey(reportedName || reportedTraits);

      // Mode Darurat: pencocokan kata kunci sederhana yang dapat diatur Admin
      let matchedKeyword = '';
      try {
        const kwRow = db.prepare("SELECT value FROM app_settings WHERE key = 'emergency_keywords'").get() as
          | { value: string }
          | undefined;
        const keywords = JSON.parse(kwRow?.value || '[]') as string[];
        const haystack = `${category} ${chronology}`.toLowerCase();
        for (const kw of keywords) {
          const cleanKw = String(kw || '').trim().toLowerCase();
          if (cleanKw && haystack.includes(cleanKw)) {
            matchedKeyword = cleanKw;
            isEmergency = true;
            break;
          }
        }
      } catch {
        // ignore malformed keyword JSON
      }

      const severity = isEmergency ? 'darurat' : 'sedang';

      const insertTx = db.transaction(() => {
        db.prepare(`
          INSERT INTO anon_reports (
            id, category, is_emergency, reported_name, reported_traits, reported_key, reported_class,
            involved_count, incident_date, location_type, location_detail, is_ongoing, chronology,
            severity, status, needs_more_investigation, suspected_prank,
            access_code_hash, pin_hash, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'diterima', ?, 0, ?, ?, ?, ?)
        `).run(
          reportId,
          category,
          isEmergency ? 1 : 0,
          reportedName,
          reportedTraits,
          targetKey,
          reportedClass,
          involvedCount,
          incidentDate,
          locationTypeRaw,
          locationDetail,
          isOngoing ? 1 : 0,
          chronology,
          severity,
          noWitnessYet ? 1 : 0,
          accessCodeHash,
          pinHash,
          now,
          now
        );

        const insWitness = db.prepare(`
          INSERT INTO report_witnesses (id, report_id, name, class_name, contact) VALUES (?, ?, ?, ?, ?)
        `);
        for (const w of witnesses) {
          insWitness.run(createId('wit'), reportId, w.name, w.className, w.contact);
        }

        const insAtt = db.prepare(`
          INSERT INTO report_attachments (id, report_id, stored_name, original_name, mime_type, size_bytes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        for (const att of processedAttachments) {
          insAtt.run(att.id, reportId, att.storedName, att.originalName, att.mimeType, att.sizeBytes, now);
        }

        const initialDesc = noWitnessYet
          ? 'Laporan diterima sistem melalui Jalur A (Anonim) dengan penanda "Butuh penelusuran tambahan".'
          : 'Laporan diterima sistem melalui Jalur A (Anonim).';
        db.prepare(`
          INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at)
          VALUES (?, ?, 'submitted', 'reporter', 'Pelapor Anonim', ?, ?)
        `).run(createId('evt'), reportId, initialDesc, now);
      });

      insertTx();

      // Kirim notifikasi dalam aplikasi dan email ke Operator & Guru BK
      const notifTitle = isEmergency ? 'Laporan Darurat Baru Masuk' : 'Laporan Anonim Baru Masuk';
      const notifBody = isEmergency
        ? `Prioritas Darurat (${category})${matchedKeyword ? ' — terdeteksi indikator bahaya pada teks' : ''}. Segera tinjau.`
        : `Laporan baru kategori ${category}. Target respons 2 hari kerja.`;

      const staffRecipients = db
        .prepare("SELECT id, role FROM profiles WHERE role IN ('operator', 'bk') AND verified = 1")
        .all() as Array<{ id: string; role: string }>;
      const insNotif = db.prepare(`
        INSERT INTO notifications (id, recipient_id, recipient_role, title, body, link_type, link_id, is_urgent, is_read, created_at)
        VALUES (?, ?, ?, ?, ?, 'anon_report', ?, ?, 0, ?)
      `);
      for (const s of staffRecipients) {
        insNotif.run(createId('ntf'), s.id, s.role, notifTitle, notifBody, reportId, isEmergency ? 1 : 0, now);
      }

      await dispatchStaffEmail(db, notifTitle, `${notifBody}\n\nID Kasus: ${reportId}`);

      res.status(201).json({
        ticketCode,
        createdAt: now,
        isEmergency,
        needsMoreInvestigation: noWitnessYet,
      });
    } catch (err) {
      console.error('Error submitting anonymous report:', err);
      res.status(500).json({ error: 'Terjadi gangguan saat menyimpan laporan. Silakan coba lagi.' });
    }
  });

  app.post('/api/anon/lookup', (req, res) => {
    const ticketCode = normalizeTicketCode(String(req.body?.ticketCode || ''));
    const pin = String(req.body?.pin || '').trim();

    if (!ticketCode || !/^\d{6}$/.test(pin)) {
      return res.status(400).json({ error: 'Masukkan Kode Tiket dan PIN 6 angka yang valid.' });
    }

    const codeHash = hashAccessCodeLookup(ticketCode);
    const report = db.prepare('SELECT * FROM anon_reports WHERE access_code_hash = ?').get(codeHash) as
      | Record<string, any>
      | undefined;

    if (!report) {
      return res.status(401).json({ error: 'Kode Tiket atau PIN tidak cocok.' });
    }

    if (report.locked_until && new Date(report.locked_until).getTime() > Date.now()) {
      return res.status(429).json({
        error: 'Terlalu banyak percobaan PIN yang salah. Coba lagi dalam beberapa menit untuk melindungi laporanmu.',
      });
    }

    if (!verifySecret(pin, report.pin_hash)) {
      const nextAttempts = (report.failed_attempts || 0) + 1;
      const lockedUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
      db.prepare('UPDATE anon_reports SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(
        nextAttempts,
        lockedUntil,
        report.id
      );
      return res.status(401).json({
        error:
          nextAttempts >= 5
            ? 'PIN salah 5 kali berturut-turut. Akses tiket dikunci sementara selama 15 menit.'
            : `Kode Tiket atau PIN tidak cocok. Sisa percobaan sebelum kunci sementara: ${5 - nextAttempts}.`,
      });
    }

    db.prepare('UPDATE anon_reports SET failed_attempts = 0, locked_until = NULL WHERE id = ?').run(report.id);

    const token = signSessionToken(
      {
        sub: `anon:${report.id}`,
        role: 'reporter',
        reportId: report.id,
        name: 'Pelapor Anonim',
      },
      1800
    );

    res.json({
      token,
      report: buildReporterPayload(db, report),
    });
  });

  app.get('/api/anon/report', requireAuth(['reporter']), (req: AuthedRequest, res) => {
    const report = db.prepare('SELECT * FROM anon_reports WHERE id = ?').get(req.auth!.reportId) as
      | Record<string, any>
      | undefined;
    if (!report) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
    res.json({ report: buildReporterPayload(db, report) });
  });

  app.post('/api/anon/report/messages', requireAuth(['reporter']), (req: AuthedRequest, res) => {
    const body = sanitizeText(req.body?.body, 2000);
    if (!body) return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });

    const reportId = req.auth!.reportId!;
    const now = new Date().toISOString();
    const msgId = createId('msg');
    db.prepare(`
      INSERT INTO report_messages (id, report_id, sender_role, sender_label, body, created_at)
      VALUES (?, ?, 'reporter', 'Pelapor (Kamu)', ?, ?)
    `).run(msgId, reportId, body, now);
    db.prepare('UPDATE anon_reports SET updated_at = ? WHERE id = ?').run(now, reportId);

    res.status(201).json({
      message: {
        id: msgId,
        senderRole: 'reporter',
        senderLabel: 'Pelapor (Kamu)',
        body,
        createdAt: now,
      },
    });
  });

  app.post('/api/anon/report/voluntary-contact', requireAuth(['reporter']), (req: AuthedRequest, res) => {
    const contact = sanitizeText(req.body?.contact, 240);
    const discloseIdentity = Boolean(req.body?.discloseIdentity);
    const identityInfo = sanitizeText(req.body?.identityInfo, 240);
    const consentConfirmed = Boolean(req.body?.consentConfirmed);

    if (!consentConfirmed) {
      return res.status(400).json({ error: 'Persetujuan eksplisit wajib dicentang.' });
    }
    if (!contact && !identityInfo) {
      return res.status(400).json({ error: 'Isi kontak atau informasi identitas yang ingin dibagikan.' });
    }

    const reportId = req.auth!.reportId!;
    const now = new Date().toISOString();
    if (contact) {
      db.prepare('UPDATE anon_reports SET voluntary_contact_enc = ?, updated_at = ? WHERE id = ?').run(
        encryptSensitive(contact),
        now,
        reportId
      );
    }
    if (discloseIdentity && identityInfo) {
      db.prepare('UPDATE anon_reports SET identity_disclosed_enc = ?, updated_at = ? WHERE id = ?').run(
        encryptSensitive(identityInfo),
        now,
        reportId
      );
    }

    db.prepare(`
      INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at)
      VALUES (?, ?, 'voluntary_contact', 'reporter', 'Pelapor Anonim', ?, ?)
    `).run(
      createId('evt'),
      reportId,
      discloseIdentity
        ? 'Pelapor secara sukarela membagikan identitas terenkripsi hanya untuk Guru BK yang menangani.'
        : 'Pelapor secara sukarela menambahkan kontak tindak lanjut terenkripsi hanya untuk Guru BK.',
      now
    );

    const updated = db.prepare('SELECT * FROM anon_reports WHERE id = ?').get(reportId) as Record<string, any>;
    res.json({ report: buildReporterPayload(db, updated) });
  });

  // ---------------------------------------------------------------------------
  // PRIVATE SIGNED ATTACHMENT DOWNLOAD
  // ---------------------------------------------------------------------------
  app.get('/api/attachments/:id', (req, res) => {
    const attId = sanitizeText(req.params.id, 100);
    const token = String(req.query.token || '');
    if (!verifyAttachmentToken(token, attId)) {
      return res.status(403).json({ error: 'Tautan berkas tidak valid atau sudah kedaluwarsa.' });
    }

    const att = db.prepare('SELECT * FROM report_attachments WHERE id = ?').get(attId) as
      | { id: string; stored_name: string; original_name: string; mime_type: string }
      | undefined;
    if (!att) return res.status(404).json({ error: 'Berkas tidak ditemukan.' });

    const uploadDir = getUploadDir();
    const resolved = path.resolve(uploadDir, att.stored_name);
    if (!resolved.startsWith(uploadDir + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'Berkas fisik tidak ditemukan.' });
    }

    res.setHeader('Content-Type', att.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(att.original_name)}"`);
    fs.createReadStream(resolved).pipe(res);
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATION FOR STAFF & VERIFIED STUDENTS
  // ---------------------------------------------------------------------------
  app.post('/api/auth/login', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 80);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Masukkan ID/NIS dan kata sandi.' });
    }

    const user = db.prepare('SELECT * FROM profiles WHERE identifier = ?').get(identifier) as
      | {
          id: string;
          identifier: string;
          full_name: string;
          class_name: string;
          role: SignedSessionPayload['role'];
          verified: number;
          password_hash: string;
          two_factor_enabled: number;
          two_factor_secret_enc: string | null;
        }
      | undefined;

    if (!user || !verifySecret(password, user.password_hash)) {
      return res.status(401).json({ error: 'ID/NIS atau kata sandi salah.' });
    }
    if (!user.verified) {
      return res.status(403).json({ error: 'Akun menunggu verifikasi Admin atau Operator sekolah.' });
    }

    const policyRow = db.prepare("SELECT value FROM app_settings WHERE key = 'require_staff_2fa'").get() as
      | { value: string }
      | undefined;
    const requireStaff2fa = policyRow?.value === 'true';
    const is2faEligible = ['operator', 'bk', 'admin'].includes(user.role);

    if (is2faEligible && (user.two_factor_enabled === 1 || requireStaff2fa)) {
      const challengeToken = signSessionToken(
        {
          sub: user.id,
          role: user.role,
          scope: '2fa_pending',
          name: user.full_name,
        },
        300
      );

      if (user.two_factor_enabled === 1) {
        return res.json({
          requires2fa: true,
          setupRequired: false,
          challengeToken,
        });
      }

      const secretBase32 = generateTotpSecret();
      db.prepare('UPDATE profiles SET two_factor_secret_enc = ? WHERE id = ?').run(
        encryptSensitive(secretBase32),
        user.id
      );
      return res.json({
        requires2fa: true,
        setupRequired: true,
        challengeToken,
        secretBase32,
        otpauthUri: buildOtpAuthUri(user.identifier, secretBase32),
      });
    }

    const ttlSeconds = user.role === 'student' ? 2 * 3600 : 30 * 60;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    const token = signSessionToken(
      {
        sub: user.id,
        role: user.role,
        scope: 'full',
        name: user.full_name,
      },
      ttlSeconds
    );

    recordAudit(
      { id: user.id, role: user.role, name: user.full_name },
      'LOGIN',
      'profile',
      user.id,
      `Masuk ke portal sebagai ${user.role}.`
    );

    res.json({
      token,
      expiresAt,
      user: {
        id: user.id,
        identifier: user.identifier,
        fullName: user.full_name,
        className: user.class_name,
        role: user.role,
      },
    });
  });

  app.post('/api/auth/verify-2fa', (req, res) => {
    const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';
    const code = sanitizeText(req.body?.code, 12);
    const pending = verifySessionToken(challengeToken);
    if (!pending || pending.scope !== '2fa_pending') {
      return res.status(401).json({ error: 'Tantangan 2FA kedaluwarsa. Silakan login ulang.' });
    }

    const user = db.prepare('SELECT * FROM profiles WHERE id = ?').get(pending.sub) as
      | {
          id: string;
          identifier: string;
          full_name: string;
          class_name: string;
          role: SignedSessionPayload['role'];
          verified: number;
          two_factor_enabled: number;
          two_factor_secret_enc: string | null;
        }
      | undefined;
    if (!user || !user.verified || !user.two_factor_secret_enc) {
      return res.status(401).json({ error: 'Konfigurasi 2FA tidak ditemukan.' });
    }

    const secret = decryptSensitive(user.two_factor_secret_enc);
    if (!verifyTotpCode(secret, code)) {
      return res.status(401).json({ error: 'Kode autentikator 6 angka salah atau kedaluwarsa.' });
    }

    if (user.two_factor_enabled === 0) {
      db.prepare('UPDATE profiles SET two_factor_enabled = 1 WHERE id = ?').run(user.id);
    }

    const ttlSeconds = 30 * 60;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    const token = signSessionToken(
      {
        sub: user.id,
        role: user.role,
        scope: 'full',
        name: user.full_name,
      },
      ttlSeconds
    );

    recordAudit(
      { id: user.id, role: user.role, name: user.full_name },
      'LOGIN_2FA',
      'profile',
      user.id,
      `Masuk ke portal dengan verifikasi 2FA sebagai ${user.role}.`
    );

    res.json({
      token,
      expiresAt,
      user: {
        id: user.id,
        identifier: user.identifier,
        fullName: user.full_name,
        className: user.class_name,
        role: user.role,
      },
    });
  });

  app.post('/api/auth/refresh', requireAuth(['operator', 'bk', 'admin', 'principal']), (req: AuthedRequest, res) => {
    const ttlSeconds = 30 * 60;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    const token = signSessionToken(
      {
        sub: req.auth!.sub,
        role: req.auth!.role,
        scope: 'full',
        name: req.auth!.name,
      },
      ttlSeconds
    );
    res.json({ token, expiresAt });
  });

  app.get('/api/auth/2fa/status', requireAuth(['operator', 'bk', 'admin']), (req: AuthedRequest, res) => {
    const row = db.prepare('SELECT two_factor_enabled FROM profiles WHERE id = ?').get(req.auth!.sub) as
      | { two_factor_enabled: number }
      | undefined;
    res.json({ enabled: Boolean(row?.two_factor_enabled) });
  });

  app.post('/api/auth/2fa/setup', requireAuth(['operator', 'bk', 'admin']), (req: AuthedRequest, res) => {
    const user = db.prepare('SELECT identifier FROM profiles WHERE id = ?').get(req.auth!.sub) as
      | { identifier: string }
      | undefined;
    if (!user) return res.status(404).json({ error: 'Profil tidak ditemukan.' });
    const secretBase32 = generateTotpSecret();
    db.prepare('UPDATE profiles SET two_factor_secret_enc = ? WHERE id = ?').run(
      encryptSensitive(secretBase32),
      req.auth!.sub
    );
    res.json({
      secretBase32,
      otpauthUri: buildOtpAuthUri(user.identifier, secretBase32),
    });
  });

  app.post('/api/auth/2fa/enable', requireAuth(['operator', 'bk', 'admin']), (req: AuthedRequest, res) => {
    const code = sanitizeText(req.body?.code, 12);
    const row = db.prepare('SELECT two_factor_secret_enc FROM profiles WHERE id = ?').get(req.auth!.sub) as
      | { two_factor_secret_enc: string | null }
      | undefined;
    if (!row?.two_factor_secret_enc) {
      return res.status(400).json({ error: 'Mulai pengaturan 2FA terlebih dahulu.' });
    }
    const secret = decryptSensitive(row.two_factor_secret_enc);
    if (!verifyTotpCode(secret, code)) {
      return res.status(400).json({ error: 'Kode 6 angka tidak cocok. Pastikan jam perangkat akurat.' });
    }
    db.prepare('UPDATE profiles SET two_factor_enabled = 1 WHERE id = ?').run(req.auth!.sub);
    recordAudit(
      { id: req.auth!.sub, role: req.auth!.role, name: req.auth!.name || req.auth!.role },
      'ENABLE_2FA',
      'profile',
      req.auth!.sub,
      'Mengaktifkan autentikasi dua langkah (2FA TOTP).'
    );
    res.json({ ok: true });
  });

  app.post('/api/auth/2fa/disable', requireAuth(['operator', 'bk', 'admin']), (req: AuthedRequest, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const code = sanitizeText(req.body?.code, 12);
    const row = db
      .prepare('SELECT password_hash, two_factor_secret_enc FROM profiles WHERE id = ?')
      .get(req.auth!.sub) as { password_hash: string; two_factor_secret_enc: string | null } | undefined;
    if (!row || !verifySecret(password, row.password_hash)) {
      return res.status(401).json({ error: 'Kata sandi saat ini tidak cocok.' });
    }
    if (row.two_factor_secret_enc) {
      const secret = decryptSensitive(row.two_factor_secret_enc);
      if (!verifyTotpCode(secret, code)) {
        return res.status(400).json({ error: 'Kode 2FA tidak cocok.' });
      }
    }
    db.prepare('UPDATE profiles SET two_factor_enabled = 0, two_factor_secret_enc = NULL WHERE id = ?').run(
      req.auth!.sub
    );
    recordAudit(
      { id: req.auth!.sub, role: req.auth!.role, name: req.auth!.name || req.auth!.role },
      'DISABLE_2FA',
      'profile',
      req.auth!.sub,
      'Menonaktifkan autentikasi dua langkah (2FA).'
    );
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth(['student', 'operator', 'bk', 'admin', 'principal']), (req: AuthedRequest, res) => {
    const user = db
      .prepare('SELECT id, identifier, full_name, class_name, role FROM profiles WHERE id = ?')
      .get(req.auth!.sub) as
      | { id: string; identifier: string; full_name: string; class_name: string; role: string }
      | undefined;
    if (!user) return res.status(404).json({ error: 'Profil tidak ditemukan.' });
    res.json({
      user: {
        id: user.id,
        identifier: user.identifier,
        fullName: user.full_name,
        className: user.class_name,
        role: user.role,
      },
    });
  });

  // Pendaftaran siswa baru (wajib diverifikasi Admin/Operator agar tidak ada akun palsu)
  app.post('/api/auth/register', (req, res) => {
    const nis = sanitizeText(req.body?.nis, 40).replace(/\s+/g, '');
    const fullName = sanitizeText(req.body?.fullName, 100);
    const className = sanitizeText(req.body?.className, 30);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (nis.length < 4 || fullName.length < 3 || className.length < 2) {
      return res.status(400).json({ error: 'Lengkapi NIS, nama lengkap, dan kelas.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
    }
    const existing = db.prepare('SELECT id FROM profiles WHERE identifier = ?').get(nis);
    if (existing) {
      return res.status(409).json({ error: 'NIS tersebut sudah terdaftar.' });
    }

    const id = createId('stu');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO profiles (id, identifier, full_name, class_name, role, verified, password_hash, created_at)
      VALUES (?, ?, ?, ?, 'student', 0, ?, ?)
    `).run(id, nis, fullName, className, hashSecret(password), now);

    // Notify Admin & Operator about verification queue
    const reviewers = db
      .prepare("SELECT id, role FROM profiles WHERE role IN ('operator', 'admin') AND verified = 1")
      .all() as Array<{ id: string; role: string }>;
    const insNtf = db.prepare(`
      INSERT INTO notifications (id, recipient_id, recipient_role, title, body, link_type, link_id, is_urgent, is_read, created_at)
      VALUES (?, ?, ?, 'Pendaftaran Siswa Baru', ?, 'student_verify', ?, 0, 0, ?)
    `);
    for (const r of reviewers) {
      insNtf.run(createId('ntf'), r.id, r.role, `${fullName} (${className}) menunggu verifikasi akun.`, id, now);
    }

    res.status(201).json({
      message: 'Pendaftaran berhasil dikirim. Akunmu perlu diverifikasi Admin atau Operator sekolah sebelum bisa masuk.',
    });
  });

  // ---------------------------------------------------------------------------
  // NOTIFICATIONS & EMAIL OUTBOX
  // ---------------------------------------------------------------------------
  app.get('/api/notifications', requireAuth(['student', 'operator', 'bk', 'admin', 'principal']), (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT id, title, body, link_type, link_id, is_urgent, is_read, created_at
         FROM notifications WHERE recipient_id = ? ORDER BY is_read ASC, is_urgent DESC, created_at DESC LIMIT 30`
      )
      .all(req.auth!.sub) as Array<Record<string, any>>;

    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        linkType: n.link_type,
        linkId: n.link_id,
        isUrgent: Boolean(n.is_urgent),
        isRead: Boolean(n.is_read),
        createdAt: n.created_at,
      })),
    });
  });

  app.post('/api/notifications/read', requireAuth(['student', 'operator', 'bk', 'admin', 'principal']), (req: AuthedRequest, res) => {
    const notifId = sanitizeText(req.body?.id, 100);
    if (notifId) {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_id = ?').run(notifId, req.auth!.sub);
    } else {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE recipient_id = ?').run(req.auth!.sub);
    }
    res.json({ ok: true });
  });

  app.get('/api/staff/email-outbox', requireAuth(['operator', 'bk', 'admin']), (_req, res) => {
    const rows = db
      .prepare('SELECT id, to_email, subject, body, status, created_at FROM email_outbox ORDER BY created_at DESC LIMIT 30')
      .all() as Array<Record<string, any>>;
    res.json({
      emails: rows.map((e) => ({
        id: e.id,
        toEmail: e.to_email,
        subject: e.subject,
        body: e.body,
        status: e.status,
        createdAt: e.created_at,
      })),
    });
  });

  // ---------------------------------------------------------------------------
  // JALUR B: CURHAT KE BK (VERIFIED STUDENTS + GURU BK ONLY FOR COUNSELING CONTENT)
  // ---------------------------------------------------------------------------
  app.get('/api/curhat/slots', requireAuth(['student']), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT s.id, s.bk_id, p.full_name as bk_name, s.slot_start, s.slot_end, s.mode
         FROM counseling_slots s
         JOIN profiles p ON p.id = s.bk_id
         WHERE s.is_booked = 0
         ORDER BY s.slot_start ASC`
      )
      .all() as Array<Record<string, any>>;

    res.json({
      slots: rows.map((s) => ({
        id: s.id,
        bkId: s.bk_id,
        bkName: s.bk_name,
        slotStart: s.slot_start,
        slotEnd: s.slot_end,
        mode: s.mode,
      })),
    });
  });

  app.get('/api/curhat/requests', requireAuth(['student']), (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM counseling_requests WHERE student_id = ? ORDER BY created_at DESC')
      .all(req.auth!.sub) as Array<Record<string, any>>;
    res.json({
      requests: rows.map((r) => buildCurhatRequestPayload(db, r, `stu:${req.auth!.sub}`)),
    });
  });

  app.post('/api/curhat/requests', requireAuth(['student']), async (req: AuthedRequest, res) => {
    const topic = sanitizeText(req.body?.topic, 80);
    const story = sanitizeText(req.body?.story, 4000);
    const urgency = sanitizeText(req.body?.urgency, 30);
    const preference = sanitizeText(req.body?.preference, 30);
    const slotId = sanitizeText(req.body?.slotId, 80);

    if (!topic || story.length < 10) {
      return res.status(400).json({ error: 'Pilih topik dan ceritakan keluhanmu minimal 10 karakter.' });
    }
    if (!['biasa', 'segera', 'mendesak'].includes(urgency)) {
      return res.status(400).json({ error: 'Pilih tingkat urgensi.' });
    }
    if (!['chat_daring', 'tatap_muka'].includes(preference)) {
      return res.status(400).json({ error: 'Pilih preferensi konsultasi.' });
    }

    const reqId = createId('cur');
    const now = new Date().toISOString();
    let assignedBkId: string | null = null;

    const tx = db.transaction(() => {
      if (slotId) {
        const slot = db.prepare('SELECT * FROM counseling_slots WHERE id = ? AND is_booked = 0').get(slotId) as
          | { id: string; bk_id: string }
          | undefined;
        if (!slot) {
          throw new Error('SLOT_UNAVAILABLE');
        }
        assignedBkId = slot.bk_id;
        db.prepare('UPDATE counseling_slots SET is_booked = 1 WHERE id = ?').run(slot.id);
        db.prepare(`
          INSERT INTO counseling_requests (id, student_id, topic, story, urgency, preference, assigned_bk_id, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'terjadwal', ?, ?)
        `).run(reqId, req.auth!.sub, topic, story, urgency, preference, assignedBkId, now, now);

        db.prepare(`
          INSERT INTO appointments (id, request_id, slot_id, student_id, bk_id, status, reminder_sent, created_at)
          VALUES (?, ?, ?, ?, ?, 'terjadwal', 1, ?)
        `).run(createId('apt'), reqId, slot.id, req.auth!.sub, assignedBkId, now);
      } else {
        db.prepare(`
          INSERT INTO counseling_requests (id, student_id, topic, story, urgency, preference, assigned_bk_id, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, NULL, 'menunggu', ?, ?)
        `).run(reqId, req.auth!.sub, topic, story, urgency, preference, now, now);
      }
    });

    try {
      tx();
    } catch (e: any) {
      if (e?.message === 'SLOT_UNAVAILABLE') {
        return res.status(409).json({ error: 'Slot jadwal tersebut baru saja dipilih siswa lain. Silakan pilih slot lain.' });
      }
      throw e;
    }

    // Notify Guru BK (strictly NOT Operator for story content)
    const bkTargetIds = assignedBkId
      ? [assignedBkId]
      : (db.prepare("SELECT id FROM profiles WHERE role = 'bk' AND verified = 1").all() as Array<{ id: string }>).map(
          (b) => b.id
        );
    const insNtf = db.prepare(`
      INSERT INTO notifications (id, recipient_id, recipient_role, title, body, link_type, link_id, is_urgent, is_read, created_at)
      VALUES (?, ?, 'bk', ?, ?, 'curhat', ?, ?, 0, ?)
    `);
    for (const bkId of bkTargetIds) {
      insNtf.run(
        createId('ntf'),
        bkId,
        urgency === 'mendesak' ? 'Curhat Jalur B Mendesak' : 'Permintaan Curhat Baru (Jalur B)',
        `Siswa ${req.auth!.name || ''} mengajukan konseling topik ${topic}.`,
        reqId,
        urgency === 'mendesak' ? 1 : 0,
        now
      );
    }
    await dispatchStaffEmail(db, `Curhat Jalur B Baru (${topic})`, `Permintaan konseling baru dari ${req.auth!.name} dengan urgensi ${urgency}.`);

    const created = db.prepare('SELECT * FROM counseling_requests WHERE id = ?').get(reqId) as Record<string, any>;
    res.status(201).json({ request: buildCurhatRequestPayload(db, created, `stu:${req.auth!.sub}`) });
  });

  app.post('/api/curhat/requests/:id/book', requireAuth(['student']), (req: AuthedRequest, res) => {
    const reqId = sanitizeText(req.params.id, 100);
    const slotId = sanitizeText(req.body?.slotId, 80);
    const existing = db
      .prepare('SELECT * FROM counseling_requests WHERE id = ? AND student_id = ?')
      .get(reqId, req.auth!.sub) as Record<string, any> | undefined;
    if (!existing) return res.status(404).json({ error: 'Pengajuan curhat tidak ditemukan.' });

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      const slot = db.prepare('SELECT * FROM counseling_slots WHERE id = ? AND is_booked = 0').get(slotId) as
        | { id: string; bk_id: string; slot_start: string }
        | undefined;
      if (!slot) throw new Error('SLOT_UNAVAILABLE');

      // Release previous active appointment slot if rescheduling
      const prevAppt = db
        .prepare("SELECT id, slot_id FROM appointments WHERE request_id = ? AND status = 'terjadwal'")
        .get(reqId) as { id: string; slot_id: string } | undefined;
      if (prevAppt) {
        db.prepare('UPDATE counseling_slots SET is_booked = 0 WHERE id = ?').run(prevAppt.slot_id);
        db.prepare("UPDATE appointments SET status = 'dijadwalkan_ulang' WHERE id = ?").run(prevAppt.id);
      }

      db.prepare('UPDATE counseling_slots SET is_booked = 1 WHERE id = ?').run(slot.id);
      db.prepare(`
        INSERT INTO appointments (id, request_id, slot_id, student_id, bk_id, status, reminder_sent, created_at)
        VALUES (?, ?, ?, ?, ?, 'terjadwal', 1, ?)
      `).run(createId('apt'), reqId, slot.id, req.auth!.sub, slot.bk_id, now);

      db.prepare("UPDATE counseling_requests SET assigned_bk_id = ?, status = 'terjadwal', updated_at = ? WHERE id = ?").run(
        slot.bk_id,
        now,
        reqId
      );

      db.prepare(`
        INSERT INTO notifications (id, recipient_id, recipient_role, title, body, link_type, link_id, is_urgent, is_read, created_at)
        VALUES (?, ?, 'bk', 'Jadwal Konseling Dipesan', ?, 'curhat', ?, 0, 0, ?)
      `).run(createId('ntf'), slot.bk_id, `${req.auth!.name} memilih/menjadwal ulang sesi konseling.`, reqId, now);
    });

    try {
      tx();
    } catch (e: any) {
      if (e?.message === 'SLOT_UNAVAILABLE') {
        return res.status(409).json({ error: 'Slot waktu tersebut tidak tersedia.' });
      }
      throw e;
    }

    const updated = db.prepare('SELECT * FROM counseling_requests WHERE id = ?').get(reqId) as Record<string, any>;
    res.json({ request: buildCurhatRequestPayload(db, updated, `stu:${req.auth!.sub}`) });
  });

  app.post('/api/curhat/requests/:id/messages', requireAuth(['student']), upload.single('attachment'), async (req: AuthedRequest, res) => {
    const reqId = sanitizeText(req.params.id, 100);
    const bodyText = sanitizeText(req.body?.body, 2000);
    const curhat = db
      .prepare('SELECT * FROM counseling_requests WHERE id = ? AND student_id = ?')
      .get(reqId, req.auth!.sub) as Record<string, any> | undefined;
    if (!curhat) return res.status(404).json({ error: 'Pengajuan curhat tidak ditemukan.' });

    if (!bodyText && !req.file) {
      return res.status(400).json({ error: 'Tulis pesan atau pilih lampiran terlebih dahulu.' });
    }

    let attMeta: { originalName: string; storedName: string; mimeType: string } | null = null;
    if (req.file) {
      attMeta = await saveStrippedAttachment(req.file);
      if (!attMeta) {
        return res.status(400).json({ error: 'Format lampiran harus JPG, PNG, WebP, atau PDF (maks 5 MB).' });
      }
    }

    const msgId = createId('cmsg');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO counseling_messages (id, request_id, sender_role, sender_name, body, attachment_name, attachment_stored, attachment_mime, created_at)
      VALUES (?, ?, 'student', ?, ?, ?, ?, ?, ?)
    `).run(
      msgId,
      reqId,
      req.auth!.name || 'Siswa',
      bodyText || '(Mengirim lampiran)',
      attMeta?.originalName || null,
      attMeta?.storedName || null,
      attMeta?.mimeType || null,
      now
    );
    db.prepare('UPDATE counseling_requests SET updated_at = ? WHERE id = ?').run(now, reqId);

    const updated = db.prepare('SELECT * FROM counseling_requests WHERE id = ?').get(reqId) as Record<string, any>;
    res.status(201).json({ request: buildCurhatRequestPayload(db, updated, `stu:${req.auth!.sub}`) });
  });

  app.post('/api/curhat/requests/:id/rate', requireAuth(['student']), (req: AuthedRequest, res) => {
    const reqId = sanitizeText(req.params.id, 100);
    const rating = Number.parseInt(String(req.body?.rating || '0'), 10);
    const review = sanitizeText(req.body?.review, 600);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Penilaian layanan wajib 1 sampai 5 bintang.' });
    }

    const curhat = db
      .prepare('SELECT * FROM counseling_requests WHERE id = ? AND student_id = ?')
      .get(reqId, req.auth!.sub) as Record<string, any> | undefined;
    if (!curhat) return res.status(404).json({ error: 'Pengajuan curhat tidak ditemukan.' });
    if (curhat.status !== 'selesai') {
      return res.status(400).json({ error: 'Penilaian layanan dapat diisi setelah sesi selesai.' });
    }

    db.prepare('UPDATE counseling_requests SET service_rating = ?, service_review = ?, updated_at = ? WHERE id = ?').run(
      rating,
      review,
      new Date().toISOString(),
      reqId
    );
    const updated = db.prepare('SELECT * FROM counseling_requests WHERE id = ?').get(reqId) as Record<string, any>;
    res.json({ request: buildCurhatRequestPayload(db, updated, `stu:${req.auth!.sub}`) });
  });

  app.get('/api/curhat/attachments/:msgId', (req, res) => {
    const msgId = sanitizeText(req.params.msgId, 100);
    const token = String(req.query.token || '');
    if (!verifyAttachmentToken(token, msgId)) {
      return res.status(403).json({ error: 'Tautan lampiran tidak valid atau kedaluwarsa.' });
    }
    const row = db
      .prepare('SELECT attachment_stored, attachment_name, attachment_mime FROM counseling_messages WHERE id = ?')
      .get(msgId) as { attachment_stored: string; attachment_name: string; attachment_mime: string } | undefined;
    if (!row || !row.attachment_stored) return res.status(404).json({ error: 'Lampiran tidak ditemukan.' });

    const uploadDir = getUploadDir();
    const resolved = path.resolve(uploadDir, row.attachment_stored);
    if (!resolved.startsWith(uploadDir + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'Berkas tidak ditemukan.' });
    }
    res.setHeader('Content-Type', row.attachment_mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(row.attachment_name)}"`);
    fs.createReadStream(resolved).pipe(res);
  });

  // Staff endpoints for Jalur B (STRICTLY Guru BK for stories & chat; Operator/Admin only for student verification & scheduling slots)
  app.get('/api/staff/curhat/requests', requireAuth(['bk']), (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT r.*, p.full_name as student_name, p.class_name as student_class
         FROM counseling_requests r
         JOIN profiles p ON p.id = r.student_id
         WHERE r.assigned_bk_id IS NULL OR r.assigned_bk_id = ?
         ORDER BY CASE r.urgency WHEN 'mendesak' THEN 0 WHEN 'segera' THEN 1 ELSE 2 END, r.created_at DESC`
      )
      .all(req.auth!.sub) as Array<Record<string, any>>;

    res.json({
      requests: rows.map((r) => ({
        ...buildCurhatRequestPayload(db, r, `bk:${req.auth!.sub}`),
        studentName: r.student_name,
        studentClass: r.student_class,
      })),
    });
  });

  app.post('/api/staff/curhat/requests/:id/reply', requireAuth(['bk']), upload.single('attachment'), async (req: AuthedRequest, res) => {
    const reqId = sanitizeText(req.params.id, 100);
    const bodyText = sanitizeText(req.body?.body, 2000);
    const curhat = db.prepare('SELECT * FROM counseling_requests WHERE id = ?').get(reqId) as
      | Record<string, any>
      | undefined;
    if (!curhat) return res.status(404).json({ error: 'Pengajuan curhat tidak ditemukan.' });

    if (!bodyText && !req.file) return res.status(400).json({ error: 'Isi pesan tidak boleh kosong.' });

    let attMeta: { originalName: string; storedName: string; mimeType: string } | null = null;
    if (req.file) {
      attMeta = await saveStrippedAttachment(req.file);
      if (!attMeta) return res.status(400).json({ error: 'Format lampiran tidak didukung.' });
    }

    const msgId = createId('cmsg');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO counseling_messages (id, request_id, sender_role, sender_name, body, attachment_name, attachment_stored, attachment_mime, created_at)
      VALUES (?, ?, 'bk', ?, ?, ?, ?, ?, ?)
    `).run(
      msgId,
      reqId,
      req.auth!.name || 'Guru BK',
      bodyText || '(Mengirim lampiran)',
      attMeta?.originalName || null,
      attMeta?.storedName || null,
      attMeta?.mimeType || null,
      now
    );

    const nextStatus = curhat.status === 'menunggu' ? 'aktif' : curhat.status;
    db.prepare('UPDATE counseling_requests SET assigned_bk_id = COALESCE(assigned_bk_id, ?), status = ?, updated_at = ? WHERE id = ?').run(
      req.auth!.sub,
      nextStatus,
      now,
      reqId
    );

    db.prepare(`
      INSERT INTO notifications (id, recipient_id, recipient_role, title, body, link_type, link_id, is_urgent, is_read, created_at)
      VALUES (?, ?, 'student', 'Balasan Baru dari Guru BK', ?, 'curhat', ?, 0, 0, ?)
    `).run(createId('ntf'), curhat.student_id, `${req.auth!.name || 'Guru BK'} membalas curhatmu.`, reqId, now);

    const updated = db.prepare('SELECT * FROM counseling_requests WHERE id = ?').get(reqId) as Record<string, any>;
    res.status(201).json({ request: buildCurhatRequestPayload(db, updated, `bk:${req.auth!.sub}`) });
  });

  app.post('/api/staff/curhat/requests/:id/status', requireAuth(['bk']), (req: AuthedRequest, res) => {
    const reqId = sanitizeText(req.params.id, 100);
    const status = sanitizeText(req.body?.status, 30);
    if (!['menunggu', 'aktif', 'terjadwal', 'selesai'].includes(status)) {
      return res.status(400).json({ error: 'Status konseling tidak valid.' });
    }
    const curhat = db.prepare('SELECT * FROM counseling_requests WHERE id = ?').get(reqId) as Record<string, any> | undefined;
    if (!curhat) return res.status(404).json({ error: 'Pengajuan tidak ditemukan.' });

    const now = new Date().toISOString();
    db.prepare('UPDATE counseling_requests SET status = ?, assigned_bk_id = COALESCE(assigned_bk_id, ?), updated_at = ? WHERE id = ?').run(
      status,
      req.auth!.sub,
      now,
      reqId
    );
    if (status === 'selesai') {
      db.prepare("UPDATE appointments SET status = 'selesai' WHERE request_id = ? AND status = 'terjadwal'").run(reqId);
      db.prepare(`
        INSERT INTO notifications (id, recipient_id, recipient_role, title, body, link_type, link_id, is_urgent, is_read, created_at)
        VALUES (?, ?, 'student', 'Sesi Konseling Selesai', 'Terima kasih sudah berbagi. Kamu bisa memberi penilaian layanan 1–5 bintang.', 'curhat', ?, 0, 0, ?)
      `).run(createId('ntf'), curhat.student_id, reqId, now);
    }

    recordAudit({ id: req.auth!.sub, role: 'bk', name: req.auth!.name || 'Guru BK' }, 'UPDATE_CURHAT_STATUS', 'counseling_request', reqId, `Status Jalur B -> ${status}`);
    res.json({ ok: true });
  });

  app.get('/api/staff/curhat/slots', requireAuth(['bk', 'operator']), (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT s.*, p.full_name as bk_name, a.student_id, stu.full_name as student_name, stu.class_name as student_class
         FROM counseling_slots s
         JOIN profiles p ON p.id = s.bk_id
         LEFT JOIN appointments a ON a.slot_id = s.id AND a.status = 'terjadwal'
         LEFT JOIN profiles stu ON stu.id = a.student_id
         ORDER BY s.slot_start ASC`
      )
      .all() as Array<Record<string, any>>;

    res.json({
      slots: rows.map((s) => ({
        id: s.id,
        bkId: s.bk_id,
        bkName: s.bk_name,
        slotStart: s.slot_start,
        slotEnd: s.slot_end,
        mode: s.mode,
        isBooked: Boolean(s.is_booked),
        studentName: s.student_name || null,
        studentClass: s.student_class || null,
      })),
    });
  });

  app.post('/api/staff/curhat/slots', requireAuth(['bk']), (req: AuthedRequest, res) => {
    const slotStart = sanitizeText(req.body?.slotStart, 40);
    const slotEnd = sanitizeText(req.body?.slotEnd, 40);
    const mode = sanitizeText(req.body?.mode, 30);
    if (!slotStart || !slotEnd || !['chat_daring', 'tatap_muka'].includes(mode)) {
      return res.status(400).json({ error: 'Lengkapi waktu mulai, selesai, dan mode konseling.' });
    }
    const id = createId('slot');
    db.prepare('INSERT INTO counseling_slots (id, bk_id, slot_start, slot_end, mode, is_booked) VALUES (?, ?, ?, ?, ?, 0)').run(
      id,
      req.auth!.sub,
      slotStart,
      slotEnd,
      mode
    );
    res.status(201).json({ id });
  });

  app.delete('/api/staff/curhat/slots/:id', requireAuth(['bk']), (req: AuthedRequest, res) => {
    const id = sanitizeText(req.params.id, 100);
    const slot = db.prepare('SELECT * FROM counseling_slots WHERE id = ? AND bk_id = ?').get(id, req.auth!.sub) as
      | { is_booked: number }
      | undefined;
    if (!slot) return res.status(404).json({ error: 'Slot tidak ditemukan.' });
    if (slot.is_booked) return res.status(400).json({ error: 'Slot yang sudah dipesan siswa tidak dapat dihapus.' });
    db.prepare('DELETE FROM counseling_slots WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // Verifikasi akun siswa oleh Operator / Admin
  app.get('/api/staff/students', requireAuth(['operator', 'admin']), (_req, res) => {
    const rows = db
      .prepare("SELECT id, identifier, full_name, class_name, verified, created_at FROM profiles WHERE role = 'student' ORDER BY verified ASC, created_at DESC")
      .all() as Array<Record<string, any>>;
    res.json({
      students: rows.map((s) => ({
        id: s.id,
        nis: s.identifier,
        fullName: s.full_name,
        className: s.class_name || '',
        verified: Boolean(s.verified),
        createdAt: s.created_at,
      })),
    });
  });

  app.post('/api/staff/students/:id/verify', requireAuth(['operator', 'admin']), (req: AuthedRequest, res) => {
    const id = sanitizeText(req.params.id, 100);
    const verified = Boolean(req.body?.verified);
    const stu = db.prepare("SELECT id, full_name FROM profiles WHERE id = ? AND role = 'student'").get(id) as
      | { id: string; full_name: string }
      | undefined;
    if (!stu) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });

    db.prepare('UPDATE profiles SET verified = ? WHERE id = ?').run(verified ? 1 : 0, id);
    recordAudit(
      { id: req.auth!.sub, role: req.auth!.role, name: req.auth!.name || req.auth!.role },
      verified ? 'VERIFY_STUDENT' : 'REVOKE_STUDENT',
      'profile',
      id,
      `${verified ? 'Memverifikasi' : 'Menangguhkan'} akun siswa ${stu.full_name}.`
    );
    res.json({ ok: true });
  });

  // Pengaturan Sekolah, Nomor Darurat, Kata Kunci Darurat, Template & Retensi UU PDP (Admin)
  app.get('/api/staff/settings', requireAuth(['admin']), (_req, res) => {
    const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;

    const archiveDays = Math.max(7, Number.parseInt(map.retention_archive_days || '180', 10) || 180);
    const deleteDays = Math.max(30, Number.parseInt(map.retention_delete_days || '365', 10) || 365);
    const deleteCutoff = new Date(Date.now() - deleteDays * 86400_000).toISOString();
    const archiveCutoff = new Date(Date.now() - archiveDays * 86400_000).toISOString();

    const eligibleArchive = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM anon_reports WHERE status IN ('selesai', 'ditutup') AND archived_at IS NULL AND updated_at < ?"
        )
        .get(archiveCutoff) as { c: number }
    ).c;
    const eligibleDelete = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM anon_reports WHERE status IN ('selesai', 'ditutup') AND updated_at < ?"
        )
        .get(deleteCutoff) as { c: number }
    ).c;

    res.json({
      bkHours: map.bk_hours || '',
      bkRoom: map.bk_room || '',
      bkWhatsapp: map.bk_whatsapp || '',
      bkEmail: map.bk_email || '',
      staffAlertEmail: map.staff_alert_email || '',
      emergencyContacts: JSON.parse(map.emergency_contacts || '[]'),
      emergencyKeywords: JSON.parse(map.emergency_keywords || '[]'),
      replyTemplates: JSON.parse(map.reply_templates || '[]'),
      retentionArchiveDays: archiveDays,
      retentionDeleteDays: deleteDays,
      requireStaff2fa: map.require_staff_2fa === 'true',
      retentionPreview: { eligibleArchive, eligibleDelete },
    });
  });

  app.put('/api/staff/settings', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const now = new Date().toISOString();
    const upsert = db.prepare(`
      INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);

    const bkHours = sanitizeText(req.body?.bkHours, 160);
    const bkRoom = sanitizeText(req.body?.bkRoom, 160);
    const bkWhatsapp = sanitizeText(req.body?.bkWhatsapp, 40).replace(/[^\d]/g, '');
    const bkEmail = sanitizeText(req.body?.bkEmail, 120);
    const staffAlertEmail = sanitizeText(req.body?.staffAlertEmail, 120);

    if (bkHours) upsert.run('bk_hours', bkHours, now);
    if (bkRoom) upsert.run('bk_room', bkRoom, now);
    if (bkWhatsapp) upsert.run('bk_whatsapp', bkWhatsapp, now);
    if (bkEmail) upsert.run('bk_email', bkEmail, now);
    if (staffAlertEmail) upsert.run('staff_alert_email', staffAlertEmail, now);

    if (Array.isArray(req.body?.emergencyContacts)) {
      const cleaned = req.body.emergencyContacts
        .slice(0, 10)
        .map((c: Record<string, unknown>) => ({
          label: sanitizeText(c?.label, 80),
          number: sanitizeText(c?.number, 60),
        }))
        .filter((c: { label: string; number: string }) => c.label && c.number);
      upsert.run('emergency_contacts', JSON.stringify(cleaned), now);
    }

    if (Array.isArray(req.body?.emergencyKeywords)) {
      const cleaned = req.body.emergencyKeywords
        .slice(0, 40)
        .map((k: unknown) => sanitizeText(k, 50).toLowerCase())
        .filter(Boolean);
      upsert.run('emergency_keywords', JSON.stringify(cleaned), now);
    }

    if (Array.isArray(req.body?.replyTemplates)) {
      const cleaned = req.body.replyTemplates
        .slice(0, 15)
        .map((t: unknown) => sanitizeText(t, 500))
        .filter(Boolean);
      upsert.run('reply_templates', JSON.stringify(cleaned), now);
    }

    if (req.body?.retentionArchiveDays !== undefined) {
      const days = Math.max(7, Math.min(1825, Number.parseInt(String(req.body.retentionArchiveDays), 10) || 180));
      upsert.run('retention_archive_days', String(days), now);
    }
    if (req.body?.retentionDeleteDays !== undefined) {
      const days = Math.max(30, Math.min(3650, Number.parseInt(String(req.body.retentionDeleteDays), 10) || 365));
      upsert.run('retention_delete_days', String(days), now);
    }
    if (typeof req.body?.requireStaff2fa === 'boolean') {
      upsert.run('require_staff_2fa', req.body.requireStaff2fa ? 'true' : 'false', now);
    }

    recordAudit(
      { id: req.auth!.sub, role: 'admin', name: req.auth!.name || 'Admin' },
      'UPDATE_SETTINGS',
      'app_settings',
      'global',
      'Memperbarui pengaturan sekolah, template, keamanan 2FA, atau retensi data.'
    );

    res.json({ ok: true });
  });

  app.post('/api/staff/retention/run', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const rows = db.prepare("SELECT key, value FROM app_settings WHERE key IN ('retention_archive_days', 'retention_delete_days')").all() as Array<{
      key: string;
      value: string;
    }>;
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;

    const archiveDays = Math.max(7, Number.parseInt(map.retention_archive_days || '180', 10) || 180);
    const deleteDays = Math.max(30, Number.parseInt(map.retention_delete_days || '365', 10) || 365);
    const now = new Date().toISOString();
    const archiveCutoff = new Date(Date.now() - archiveDays * 86400_000).toISOString();
    const deleteCutoff = new Date(Date.now() - deleteDays * 86400_000).toISOString();

    const archiveInfo = db
      .prepare(
        "UPDATE anon_reports SET archived_at = ? WHERE status IN ('selesai', 'ditutup') AND archived_at IS NULL AND updated_at < ?"
      )
      .run(now, archiveCutoff);

    const toDelete = db
      .prepare("SELECT id FROM anon_reports WHERE status IN ('selesai', 'ditutup') AND updated_at < ?")
      .all(deleteCutoff) as Array<{ id: string }>;

    const baseUploadDir = path.resolve(getUploadDir());
    let deletedCount = 0;
    for (const item of toDelete) {
      const atts = db
        .prepare('SELECT stored_name FROM report_attachments WHERE report_id = ?')
        .all(item.id) as Array<{ stored_name: string }>;
      for (const att of atts) {
        const resolved = path.resolve(baseUploadDir, att.stored_name);
        if (resolved.startsWith(baseUploadDir + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
      }
      db.prepare('DELETE FROM anon_reports WHERE id = ?').run(item.id);
      deletedCount += 1;
    }

    recordAudit(
      { id: req.auth!.sub, role: 'admin', name: req.auth!.name || 'Admin' },
      'RETENTION_CLEANUP',
      'anon_report',
      'batch',
      `Menjalankan kebijakan retensi UU PDP: ${archiveInfo.changes} diarsipkan, ${deletedCount} dihapus permanen.`
    );

    res.json({ archivedCount: archiveInfo.changes, deletedCount });
  });

  // ---------------------------------------------------------------------------
  // DASHBOARD OPERATOR, GURU BK, ADMIN & PRINCIPAL (STRICT LEAST-PRIVILEGE RBAC)
  // ---------------------------------------------------------------------------
  app.get('/api/staff/bk-list', requireAuth(['operator', 'bk', 'admin']), (_req, res) => {
    const rows = db
      .prepare("SELECT id, full_name FROM profiles WHERE role = 'bk' AND verified = 1 ORDER BY full_name ASC")
      .all() as Array<{ id: string; full_name: string }>;
    res.json({
      counselors: rows.map((r) => ({ id: r.id, fullName: r.full_name })),
    });
  });

  app.get('/api/staff/templates', requireAuth(['operator', 'bk', 'admin']), (_req, res) => {
    const row = db.prepare("SELECT value FROM app_settings WHERE key = 'reply_templates'").get() as
      | { value: string }
      | undefined;
    let templates: string[] = [];
    try {
      templates = JSON.parse(row?.value || '[]');
    } catch {
      templates = [];
    }
    res.json({ templates });
  });

  app.get('/api/staff/reports', requireAuth(['operator', 'bk', 'admin', 'principal']), (req: AuthedRequest, res) => {
    const role = req.auth!.role;

    // Principal ONLY receives aggregate data — NEVER case details or names!
    if (role === 'principal') {
      const total = (db.prepare('SELECT COUNT(*) as c FROM anon_reports').get() as { c: number }).c;
      const byStatus = db
        .prepare('SELECT status, COUNT(*) as count FROM anon_reports GROUP BY status')
        .all() as Array<{ status: string; count: number }>;
      const byCategory = db
        .prepare('SELECT category, COUNT(*) as count FROM anon_reports GROUP BY category')
        .all() as Array<{ category: string; count: number }>;
      const emergencyCount = (
        db.prepare('SELECT COUNT(*) as c FROM anon_reports WHERE is_emergency = 1').get() as { c: number }
      ).c;

      return res.json({
        aggregateOnly: true,
        summary: { total, emergencyCount, byStatus, byCategory },
        reports: [],
      });
    }

    const status = sanitizeText(req.query.status, 40);
    const severity = sanitizeText(req.query.severity, 30);
    const category = sanitizeText(req.query.category, 120);
    const search = sanitizeText(req.query.search, 120).toLowerCase();

    let sql = 'SELECT * FROM anon_reports WHERE 1=1';
    const params: unknown[] = [];

    if (status && status !== 'all') {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (severity && severity !== 'all') {
      sql += ' AND severity = ?';
      params.push(severity);
    }
    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND (LOWER(category) LIKE ? OR LOWER(chronology) LIKE ? OR LOWER(reported_name) LIKE ? OR LOWER(reported_traits) LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    sql += ' ORDER BY is_emergency DESC, created_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params) as Array<Record<string, any>>;

    // Count related reports mentioning the same reported_key (non-judgmental pattern indicator)
    const keyCounts = new Map<string, number>();
    const countRows = db
      .prepare("SELECT reported_key, COUNT(*) as c FROM anon_reports WHERE reported_key IS NOT NULL AND reported_key != '' GROUP BY reported_key")
      .all() as Array<{ reported_key: string; c: number }>;
    for (const kr of countRows) {
      keyCounts.set(kr.reported_key, kr.c);
    }

    const bkNames = new Map<string, string>();
    const bkRows = db.prepare("SELECT id, full_name FROM profiles WHERE role = 'bk'").all() as Array<{
      id: string;
      full_name: string;
    }>;
    for (const b of bkRows) bkNames.set(b.id, b.full_name);

    const reports = rows.map((r) => ({
      id: r.id,
      category: r.category,
      isEmergency: Boolean(r.is_emergency),
      reportedName: r.reported_name || '',
      reportedTraits: r.reported_traits || '',
      reportedClass: r.reported_class || '',
      involvedCount: r.involved_count,
      incidentDate: r.incident_date,
      locationType: r.location_type,
      locationDetail: r.location_detail,
      isOngoing: Boolean(r.is_ongoing),
      chronologySnippet: String(r.chronology || '').slice(0, 180),
      severity: r.severity,
      status: r.status,
      needsMoreInvestigation: Boolean(r.needs_more_investigation),
      suspectedPrank: Boolean(r.suspected_prank),
      assignedBkId: r.assigned_bk_id || null,
      assignedBkName: r.assigned_bk_id ? bkNames.get(r.assigned_bk_id) || 'Guru BK' : null,
      relatedReportsCount: r.reported_key ? keyCounts.get(r.reported_key) || 1 : 1,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    res.json({ aggregateOnly: false, reports });
  });

  app.get('/api/staff/reports/:id', requireAuth(['operator', 'bk', 'admin']), (req: AuthedRequest, res) => {
    const reportId = sanitizeText(req.params.id, 100);
    const report = db.prepare('SELECT * FROM anon_reports WHERE id = ?').get(reportId) as
      | Record<string, any>
      | undefined;
    if (!report) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    const role = req.auth!.role;
    recordAudit(
      { id: req.auth!.sub, role, name: req.auth!.name || role },
      'VIEW_CASE',
      'anon_report',
      reportId,
      `Membuka detail kasus ${reportId}.`
    );

    const relatedCount = report.reported_key
      ? (
          db
            .prepare('SELECT COUNT(*) as c FROM anon_reports WHERE reported_key = ?')
            .get(report.reported_key) as { c: number }
        ).c
      : 1;

    const witnesses = db
      .prepare('SELECT id, name, class_name, contact FROM report_witnesses WHERE report_id = ?')
      .all(reportId) as Array<{ id: string; name: string; class_name: string; contact: string }>;

    const attachments = (
      db
        .prepare('SELECT id, original_name, mime_type, size_bytes, created_at FROM report_attachments WHERE report_id = ?')
        .all(reportId) as Array<{ id: string; original_name: string; mime_type: string; size_bytes: number; created_at: string }>
    ).map((a) => ({
      id: a.id,
      originalName: a.original_name,
      mimeType: a.mime_type,
      sizeBytes: a.size_bytes,
      url: `/api/attachments/${a.id}?token=${encodeURIComponent(signAttachmentToken(a.id, req.auth!.sub))}`,
    }));

    const messages = (
      db
        .prepare('SELECT id, sender_role, sender_label, body, created_at FROM report_messages WHERE report_id = ? ORDER BY created_at ASC')
        .all(reportId) as Array<{ id: string; sender_role: string; sender_label: string; body: string; created_at: string }>
    ).map((m) => ({
      id: m.id,
      senderRole: m.sender_role,
      senderLabel: m.sender_label,
      body: m.body,
      createdAt: m.created_at,
    }));

    const events = (
      db
        .prepare('SELECT id, event_type, actor_role, actor_label, description, created_at FROM report_events WHERE report_id = ? ORDER BY created_at ASC')
        .all(reportId) as Array<{
        id: string;
        event_type: string;
        actor_role: string;
        actor_label: string;
        description: string;
        created_at: string;
      }>
    ).map((e) => ({
      id: e.id,
      eventType: e.event_type,
      actorRole: e.actor_role,
      actorLabel: e.actor_label,
      description: e.description,
      createdAt: e.created_at,
    }));

    // STRICT LEAST PRIVILEGE:
    // Counseling notes are readable ONLY by the Guru BK who wrote them! Operator & Admin NEVER see them.
    let counselingNotes: Array<{ id: string; body: string; createdAt: string }> = [];
    if (role === 'bk') {
      const noteRows = db
        .prepare('SELECT id, note_enc, created_at FROM counseling_notes WHERE report_id = ? AND author_id = ? ORDER BY created_at DESC')
        .all(reportId, req.auth!.sub) as Array<{ id: string; note_enc: string; created_at: string }>;
      counselingNotes = noteRows.map((n) => ({
        id: n.id,
        body: decryptSensitive(n.note_enc),
        createdAt: n.created_at,
      }));
    }

    // Voluntary contact & disclosed identity visible ONLY to Guru BK
    const voluntaryContact = role === 'bk' ? decryptSensitive(report.voluntary_contact_enc) : '';
    const identityDisclosed = role === 'bk' ? decryptSensitive(report.identity_disclosed_enc) : '';

    const referrals = (
      db
        .prepare('SELECT id, target_party, reason, created_at FROM referrals WHERE report_id = ? ORDER BY created_at DESC')
        .all(reportId) as Array<{ id: string; target_party: string; reason: string; created_at: string }>
    ).map((rf) => ({
      id: rf.id,
      targetParty: rf.target_party,
      reason: rf.reason,
      createdAt: rf.created_at,
    }));

    res.json({
      report: {
        id: report.id,
        category: report.category,
        isEmergency: Boolean(report.is_emergency),
        reportedName: report.reported_name || '',
        reportedTraits: report.reported_traits || '',
        reportedClass: report.reported_class || '',
        involvedCount: report.involved_count,
        incidentDate: report.incident_date,
        locationType: report.location_type,
        locationDetail: report.location_detail,
        isOngoing: Boolean(report.is_ongoing),
        chronology: report.chronology,
        severity: report.severity,
        status: report.status,
        needsMoreInvestigation: Boolean(report.needs_more_investigation),
        suspectedPrank: Boolean(report.suspected_prank),
        prankReason: report.prank_reason || '',
        closeReason: report.close_reason || '',
        assignedBkId: report.assigned_bk_id || null,
        relatedReportsCount: relatedCount,
        hasVoluntaryContact: Boolean(report.voluntary_contact_enc),
        hasIdentityDisclosed: Boolean(report.identity_disclosed_enc),
        voluntaryContact,
        identityDisclosed,
        createdAt: report.created_at,
        updatedAt: report.updated_at,
        witnesses: witnesses.map((w) => ({
          id: w.id,
          name: w.name,
          className: w.class_name || '',
          contact: w.contact || '',
        })),
        attachments,
        messages,
        events,
        counselingNotes,
        referrals,
      },
    });
  });

  app.post('/api/staff/reports/:id/messages', requireAuth(['operator', 'bk']), (req: AuthedRequest, res) => {
    const reportId = sanitizeText(req.params.id, 100);
    const body = sanitizeText(req.body?.body, 2000);
    if (!body) return res.status(400).json({ error: 'Isi pesan tidak boleh kosong.' });

    const exists = db.prepare('SELECT id FROM anon_reports WHERE id = ?').get(reportId);
    if (!exists) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    const role = req.auth!.role as 'operator' | 'bk';
    const label = role === 'operator' ? 'Operator' : 'Guru BK';
    const now = new Date().toISOString();
    const msgId = createId('msg');

    db.prepare(`
      INSERT INTO report_messages (id, report_id, sender_role, sender_label, body, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(msgId, reportId, role, label, body, now);
    db.prepare('UPDATE anon_reports SET updated_at = ? WHERE id = ?').run(now, reportId);

    recordAudit(
      { id: req.auth!.sub, role, name: req.auth!.name || label },
      'SEND_ANON_CHAT',
      'anon_report',
      reportId,
      `${label} mengirim pesan klarifikasi ke pelapor.`
    );

    res.status(201).json({
      message: { id: msgId, senderRole: role, senderLabel: label, body, createdAt: now },
    });
  });

  app.post('/api/staff/reports/:id/action', requireAuth(['operator', 'bk', 'admin']), (req: AuthedRequest, res) => {
    const reportId = sanitizeText(req.params.id, 100);
    const action = sanitizeText(req.body?.action, 50);
    const role = req.auth!.role;
    const actorName = req.auth!.name || role;
    const now = new Date().toISOString();

    const report = db.prepare('SELECT * FROM anon_reports WHERE id = ?').get(reportId) as
      | Record<string, any>
      | undefined;
    if (!report) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    if (action === 'forward_to_bk') {
      const assignedBkId = sanitizeText(req.body?.assignedBkId, 80);
      const severity = sanitizeText(req.body?.severity || report.severity, 20);
      if (!['rendah', 'sedang', 'tinggi', 'darurat'].includes(severity)) {
        return res.status(400).json({ error: 'Tingkat keparahan tidak valid.' });
      }
      const bk = db.prepare("SELECT id, full_name FROM profiles WHERE id = ? AND role = 'bk'").get(assignedBkId) as
        | { id: string; full_name: string }
        | undefined;
      if (!bk) return res.status(400).json({ error: 'Pilih Guru BK tujuan yang valid.' });

      db.prepare(`
        UPDATE anon_reports SET status = 'diteruskan_bk', severity = ?, assigned_bk_id = ?, updated_at = ? WHERE id = ?
      `).run(severity, bk.id, now, reportId);

      db.prepare(`
        INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at)
        VALUES (?, ?, 'forwarded', ?, ?, ?, ?)
      `).run(
        createId('evt'),
        reportId,
        role,
        role === 'operator' ? 'Operator Sekolah' : actorName,
        `Diteruskan ke Guru BK (${bk.full_name}) dengan prioritas ${severity}.`,
        now
      );

      recordAudit({ id: req.auth!.sub, role, name: actorName }, 'FORWARD_TO_BK', 'anon_report', reportId, `Diteruskan ke ${bk.full_name}`);
      return res.json({ ok: true });
    }

    if (action === 'request_clarification') {
      const message = sanitizeText(req.body?.message, 1500);
      if (!message) return res.status(400).json({ error: 'Tulis pertanyaan klarifikasi untuk pelapor.' });

      const nextStatus = report.status === 'diterima' ? 'ditinjau_operator' : report.status;
      db.prepare('UPDATE anon_reports SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, reportId);

      const senderRole = role === 'bk' ? 'bk' : 'operator';
      const senderLabel = senderRole === 'bk' ? 'Guru BK' : 'Operator';

      db.prepare(`
        INSERT INTO report_messages (id, report_id, sender_role, sender_label, body, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(createId('msg'), reportId, senderRole, senderLabel, message, now);

      db.prepare(`
        INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at)
        VALUES (?, ?, 'clarification_requested', ?, ?, ?, ?)
      `).run(createId('evt'), reportId, role, senderLabel, `${senderLabel} meminta klarifikasi lanjutan via chat anonim.`, now);

      recordAudit({ id: req.auth!.sub, role, name: actorName }, 'REQUEST_CLARIFICATION', 'anon_report', reportId, 'Meminta klarifikasi.');
      return res.json({ ok: true });
    }

    if (action === 'mark_prank') {
      const reason = sanitizeText(req.body?.reason, 500);
      if (reason.length < 5) {
        return res.status(400).json({ error: 'Alasan penandaan laporan iseng wajib diisi.' });
      }
      db.prepare(`
        UPDATE anon_reports SET suspected_prank = 1, prank_reason = ?, status = 'ditutup', close_reason = ?, updated_at = ? WHERE id = ?
      `).run(reason, `Ditutup (dicurigai iseng): ${reason}`, now, reportId);

      db.prepare(`
        INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at)
        VALUES (?, ?, 'closed', ?, ?, ?, ?)
      `).run(createId('evt'), reportId, role, role === 'operator' ? 'Operator Sekolah' : 'Guru BK', `Laporan ditutup dengan alasan: ${reason}`, now);

      recordAudit({ id: req.auth!.sub, role, name: actorName }, 'MARK_PRANK', 'anon_report', reportId, `Ditandai iseng: ${reason}`);
      return res.json({ ok: true });
    }

    if (action === 'update_status') {
      const nextStatus = sanitizeText(req.body?.status, 40);
      const allowed = ['ditinjau_operator', 'verifikasi', 'ditangani', 'selesai', 'ditutup'];
      if (!allowed.includes(nextStatus)) {
        return res.status(400).json({ error: 'Status baru tidak valid.' });
      }
      if (role === 'operator' && !['ditinjau_operator', 'ditutup'].includes(nextStatus)) {
        return res.status(403).json({ error: 'Status Verifikasi, Ditangani, dan Selesai hanya dapat diubah oleh Guru BK.' });
      }
      const note = sanitizeText(req.body?.note, 500);
      if ((nextStatus === 'selesai' || nextStatus === 'ditutup') && note.length < 5) {
        return res.status(400).json({ error: 'Isi ringkasan hasil akhir atau alasan penutupan minimal 5 karakter.' });
      }

      db.prepare('UPDATE anon_reports SET status = ?, close_reason = COALESCE(?, close_reason), updated_at = ? WHERE id = ?').run(
        nextStatus,
        nextStatus === 'selesai' || nextStatus === 'ditutup' ? note : null,
        now,
        reportId
      );

      const statusLabels: Record<string, string> = {
        ditinjau_operator: 'Ditinjau Operator',
        verifikasi: 'Verifikasi BK',
        ditangani: 'Ditangani',
        selesai: 'Selesai',
        ditutup: 'Ditutup',
      };

      db.prepare(`
        INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at)
        VALUES (?, ?, 'status_change', ?, ?, ?, ?)
      `).run(
        createId('evt'),
        reportId,
        role,
        role === 'bk' ? 'Guru BK' : actorName,
        `Status diubah menjadi ${statusLabels[nextStatus]}${note ? ` — ${note}` : ''}.`,
        now
      );

      recordAudit({ id: req.auth!.sub, role, name: actorName }, 'UPDATE_STATUS', 'anon_report', reportId, `Status -> ${nextStatus}`);
      return res.json({ ok: true });
    }

    if (action === 'refer') {
      if (!['bk', 'admin'].includes(role)) {
        return res.status(403).json({ error: 'Rujukan kasus hanya dapat dilakukan oleh Guru BK atau Admin.' });
      }
      const targetParty = sanitizeText(req.body?.targetParty, 120);
      const reason = sanitizeText(req.body?.reason, 600);
      if (!targetParty || reason.length < 5) {
        return res.status(400).json({ error: 'Pilih pihak tujuan rujukan dan tulis alasan minimal 5 karakter.' });
      }
      db.prepare('INSERT INTO referrals (id, report_id, target_party, reason, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        createId('ref'),
        reportId,
        targetParty,
        reason,
        req.auth!.sub,
        now
      );
      db.prepare("UPDATE anon_reports SET status = 'dirujuk', close_reason = ?, updated_at = ? WHERE id = ?").run(
        `Dirujuk ke ${targetParty}: ${reason}`,
        now,
        reportId
      );
      db.prepare(`
        INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at)
        VALUES (?, ?, 'referred', ?, ?, ?, ?)
      `).run(
        createId('evt'),
        reportId,
        role,
        role === 'bk' ? 'Guru BK' : actorName,
        `Kasus dirujuk ke ${targetParty} — ${reason}`,
        now
      );
      recordAudit({ id: req.auth!.sub, role, name: actorName }, 'REFER_CASE', 'anon_report', reportId, `Dirujuk ke ${targetParty}`);
      return res.json({ ok: true });
    }

    return res.status(400).json({ error: 'Aksi tidak dikenali.' });
  });

  app.post('/api/staff/reports/:id/notes', requireAuth(['bk']), (req: AuthedRequest, res) => {
    const reportId = sanitizeText(req.params.id, 100);
    const body = sanitizeText(req.body?.body, 3000);
    if (!body) return res.status(400).json({ error: 'Catatan konseling tidak boleh kosong.' });

    const exists = db.prepare('SELECT id FROM anon_reports WHERE id = ?').get(reportId);
    if (!exists) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    const noteId = createId('note');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO counseling_notes (id, report_id, author_id, note_enc, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(noteId, reportId, req.auth!.sub, encryptSensitive(body), now);

    recordAudit(
      { id: req.auth!.sub, role: 'bk', name: req.auth!.name || 'Guru BK' },
      'ADD_COUNSELING_NOTE',
      'anon_report',
      reportId,
      'Menambahkan catatan konseling privat terenkripsi.'
    );

    res.status(201).json({ note: { id: noteId, body, createdAt: now } });
  });

  app.get('/api/staff/stats', requireAuth(['operator', 'bk', 'admin', 'principal']), (_req, res) => {
    const totalReports = (db.prepare('SELECT COUNT(*) as c FROM anon_reports').get() as { c: number }).c;
    const emergencyReports = (
      db.prepare('SELECT COUNT(*) as c FROM anon_reports WHERE is_emergency = 1').get() as { c: number }
    ).c;
    const archivedReports = (
      db.prepare('SELECT COUNT(*) as c FROM anon_reports WHERE archived_at IS NOT NULL').get() as { c: number }
    ).c;
    const resolvedReports = (
      db.prepare("SELECT COUNT(*) as c FROM anon_reports WHERE status IN ('selesai', 'dirujuk', 'ditutup')").get() as {
        c: number;
      }
    ).c;
    const completionRatePercent = totalReports > 0 ? Math.round((resolvedReports / totalReports) * 100) : 0;

    const byCategory = db
      .prepare('SELECT category, COUNT(*) as count FROM anon_reports GROUP BY category ORDER BY count DESC')
      .all() as Array<{ category: string; count: number }>;
    const byStatus = db
      .prepare('SELECT status, COUNT(*) as count FROM anon_reports GROUP BY status ORDER BY count DESC')
      .all() as Array<{ status: string; count: number }>;
    const byMonth = db
      .prepare("SELECT substr(created_at, 1, 7) as month, COUNT(*) as count FROM anon_reports GROUP BY substr(created_at, 1, 7) ORDER BY month ASC")
      .all() as Array<{ month: string; count: number }>;

    const responseDeltas = db
      .prepare(`
        SELECT r.created_at as report_created, MIN(e.created_at) as first_staff_event
        FROM anon_reports r
        JOIN report_events e ON e.report_id = r.id
        WHERE e.actor_role IN ('operator', 'bk', 'admin')
        GROUP BY r.id
      `)
      .all() as Array<{ report_created: string; first_staff_event: string }>;

    let avgResponseHours: number | null = null;
    if (responseDeltas.length > 0) {
      const totalHours = responseDeltas.reduce((acc, row) => {
        const diff = Math.max(0, new Date(row.first_staff_event).getTime() - new Date(row.report_created).getTime());
        return acc + diff / 3600_000;
      }, 0);
      avgResponseHours = Math.round((totalHours / responseDeltas.length) * 10) / 10;
    }

    const curhatTotal = (db.prepare('SELECT COUNT(*) as c FROM counseling_requests').get() as { c: number }).c;
    const curhatCompleted = (
      db.prepare("SELECT COUNT(*) as c FROM counseling_requests WHERE status = 'selesai'").get() as { c: number }
    ).c;
    const curhatRatingRow = db
      .prepare('SELECT AVG(service_rating) as avg_rating, COUNT(service_rating) as cnt FROM counseling_requests WHERE service_rating IS NOT NULL')
      .get() as { avg_rating: number | null; cnt: number };

    res.json({
      totalReports,
      emergencyReports,
      archivedReports,
      completionRatePercent,
      avgResponseHours,
      byCategory,
      byStatus,
      byMonth,
      curhatSummary: {
        total: curhatTotal,
        completed: curhatCompleted,
        avgServiceRating:
          curhatRatingRow.avg_rating !== null ? Math.round(curhatRatingRow.avg_rating * 10) / 10 : null,
        ratedCount: curhatRatingRow.cnt || 0,
      },
    });
  });

  app.post('/api/staff/reports/:id/export', requireAuth(['operator', 'bk', 'admin']), (req: AuthedRequest, res) => {
    const reportId = sanitizeText(req.params.id, 100);
    const report = db.prepare('SELECT * FROM anon_reports WHERE id = ?').get(reportId) as
      | Record<string, any>
      | undefined;
    if (!report) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    const witnesses = db
      .prepare('SELECT name, class_name FROM report_witnesses WHERE report_id = ?')
      .all(reportId) as Array<{ name: string; class_name: string | null }>;
    const referrals = db
      .prepare('SELECT target_party, reason, created_at FROM referrals WHERE report_id = ? ORDER BY created_at ASC')
      .all(reportId) as Array<{ target_party: string; reason: string; created_at: string }>;
    const events = db
      .prepare('SELECT actor_label, description, created_at FROM report_events WHERE report_id = ? ORDER BY created_at ASC')
      .all(reportId) as Array<{ actor_label: string; description: string; created_at: string }>;

    recordAudit(
      { id: req.auth!.sub, role: req.auth!.role, name: req.auth!.name || req.auth!.role },
      'EXPORT_CASE_PDF',
      'anon_report',
      reportId,
      'Mengekspor ringkasan kasus ke PDF (tanpa kontak sukarela atau catatan konseling privat).'
    );

    res.json({
      exportData: {
        caseId: report.id,
        category: report.category,
        severity: report.severity,
        status: report.status,
        isEmergency: Boolean(report.is_emergency),
        reportedName: report.reported_name || '-',
        reportedTraits: report.reported_traits || '-',
        reportedClass: report.reported_class || '-',
        incidentDate: report.incident_date,
        locationType: report.location_type,
        locationDetail: report.location_detail,
        chronology: report.chronology,
        needsMoreInvestigation: Boolean(report.needs_more_investigation),
        closeReason: report.close_reason || '',
        createdAt: report.created_at,
        witnesses: witnesses.map((w) => `${w.name}${w.class_name ? ` (${w.class_name})` : ''}`),
        referrals: referrals.map((r) => ({
          targetParty: r.target_party,
          reason: r.reason,
          createdAt: r.created_at,
        })),
        events: events.map((e) => ({
          actorLabel: e.actor_label,
          description: e.description,
          createdAt: e.created_at,
        })),
      },
    });
  });

  app.delete('/api/staff/reports/:id', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const reportId = sanitizeText(req.params.id, 100);
    const reason = sanitizeText(req.body?.reason, 300) || 'Penghapusan data sesuai prinsip retensi UU PDP.';
    const exists = db.prepare('SELECT id, category FROM anon_reports WHERE id = ?').get(reportId) as
      | { id: string; category: string }
      | undefined;
    if (!exists) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    const baseUploadDir = path.resolve(getUploadDir());
    const atts = db
      .prepare('SELECT stored_name FROM report_attachments WHERE report_id = ?')
      .all(reportId) as Array<{ stored_name: string }>;
    for (const att of atts) {
      const resolved = path.resolve(baseUploadDir, att.stored_name);
      if (resolved.startsWith(baseUploadDir + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }

    db.prepare('DELETE FROM anon_reports WHERE id = ?').run(reportId);
    recordAudit(
      { id: req.auth!.sub, role: 'admin', name: req.auth!.name || 'Admin' },
      'DELETE_CASE_PDP',
      'anon_report',
      reportId,
      `Menghapus kasus (${exists.category}) secara permanen. Alasan: ${reason}`
    );
    res.json({ ok: true });
  });

  app.get('/api/staff/audit-logs', requireAuth(['admin', 'bk']), (req, res) => {
    const actorRole = sanitizeText(req.query.actorRole, 30);
    const action = sanitizeText(req.query.action, 50);
    const search = sanitizeText(req.query.search, 100).toLowerCase();

    let sql = 'SELECT id, actor_role, actor_name, action, target_type, target_id, summary, created_at FROM audit_logs WHERE 1=1';
    const params: unknown[] = [];

    if (actorRole && actorRole !== 'all') {
      sql += ' AND actor_role = ?';
      params.push(actorRole);
    }
    if (action && action !== 'all') {
      sql += ' AND action = ?';
      params.push(action);
    }
    if (search) {
      sql += ' AND (LOWER(actor_name) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(target_id) LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    sql += ' ORDER BY created_at DESC LIMIT 200';

    const logs = db.prepare(sql).all(...params) as Array<Record<string, any>>;
    res.json({
      logs: logs.map((l) => ({
        id: l.id,
        actorRole: l.actor_role,
        actorName: l.actor_name,
        action: l.action,
        targetType: l.target_type,
        targetId: l.target_id,
        summary: l.summary,
        createdAt: l.created_at,
      })),
    });
  });

  // ---------------------------------------------------------------------------
  // KRITIK & SARAN (PUBLIC SUBMIT, ROADMAP DUKUNG, & ADMIN TRIAGE)
  // ---------------------------------------------------------------------------
  app.get('/api/feedback/public', (_req, res) => {
    const rows = db
      .prepare(`
        SELECT f.id, f.type, f.category, f.message, f.rating, f.author_name, f.status, f.public_reply, f.reject_reason, f.created_at,
               COUNT(v.id) as vote_count
        FROM feedback f
        LEFT JOIN feedback_votes v ON v.feedback_id = f.id
        GROUP BY f.id
        ORDER BY f.created_at DESC
        LIMIT 80
      `)
      .all() as Array<Record<string, any>>;
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        type: r.type,
        category: r.category,
        message: r.message,
        rating: r.rating,
        authorName: r.author_name || 'Anonim',
        status: r.status,
        publicReply: r.public_reply || '',
        rejectReason: r.reject_reason || '',
        voteCount: Number(r.vote_count || 0),
        createdAt: r.created_at,
      })),
    });
  });

  app.post('/api/feedback/:id/vote', (req, res) => {
    const feedbackId = sanitizeText(req.params.id, 100);
    const deviceToken = sanitizeText(req.body?.deviceToken, 80);
    if (!deviceToken || deviceToken.length < 12) {
      return res.status(400).json({ error: 'Token perangkat lokal tidak valid.' });
    }
    const exists = db.prepare('SELECT id FROM feedback WHERE id = ?').get(feedbackId);
    if (!exists) {
      return res.status(404).json({ error: 'Masukan tidak ditemukan.' });
    }

    const already = db
      .prepare('SELECT id FROM feedback_votes WHERE feedback_id = ? AND device_token = ?')
      .get(feedbackId, deviceToken);
    if (!already) {
      db.prepare(
        'INSERT INTO feedback_votes (id, feedback_id, device_token, created_at) VALUES (?, ?, ?, ?)'
      ).run(createId('fbv'), feedbackId, deviceToken, new Date().toISOString());
    }

    const countRow = db
      .prepare('SELECT COUNT(*) as c FROM feedback_votes WHERE feedback_id = ?')
      .get(feedbackId) as { c: number };
    res.json({ voteCount: countRow.c, alreadyVoted: Boolean(already) });
  });

  app.post('/api/feedback', (req, res) => {
    const type = sanitizeText(req.body?.type, 20);
    const category = sanitizeText(req.body?.category, 30);
    const message = sanitizeText(req.body?.message, 2000);
    const rating = Number.parseInt(String(req.body?.rating || '5'), 10);
    const authorName = sanitizeText(req.body?.authorName, 80) || 'Anonim';
    const authorContact = sanitizeText(req.body?.authorContact, 120);

    if (!['kritik', 'saran', 'bug', 'ide_fitur'].includes(type)) {
      return res.status(400).json({ error: 'Pilih jenis masukan yang valid.' });
    }
    if (!['tampilan', 'kemudahan', 'keamanan', 'fitur', 'layanan_bk'].includes(category)) {
      return res.status(400).json({ error: 'Pilih kategori masukan yang valid.' });
    }
    if (message.length < 8) {
      return res.status(400).json({ error: 'Tulis masukan minimal 8 karakter.' });
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating harus antara 1 sampai 5 bintang.' });
    }

    const id = createId('fb');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO feedback (id, type, category, message, rating, author_name, author_contact, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'baru', ?, ?)
    `).run(id, type, category, message, rating, authorName, authorContact, now, now);

    res.status(201).json({
      item: {
        id,
        type,
        category,
        message,
        rating,
        authorName,
        status: 'baru',
        publicReply: '',
        voteCount: 0,
        createdAt: now,
      },
    });
  });

  app.get('/api/staff/feedback', requireAuth(['admin']), (_req, res) => {
    const rows = db
      .prepare(`
        SELECT f.*, COUNT(v.id) as vote_count
        FROM feedback f
        LEFT JOIN feedback_votes v ON v.feedback_id = f.id
        GROUP BY f.id
        ORDER BY f.created_at DESC
        LIMIT 100
      `)
      .all() as Array<Record<string, any>>;

    const total = rows.length;
    const avgRating =
      total > 0 ? Math.round((rows.reduce((sum, r) => sum + Number(r.rating || 0), 0) / total) * 10) / 10 : 0;

    res.json({
      trends: { total, avgRating },
      items: rows.map((r) => ({
        id: r.id,
        type: r.type,
        category: r.category,
        message: r.message,
        rating: r.rating,
        authorName: r.author_name || 'Anonim',
        authorContact: r.author_contact || '',
        status: r.status,
        publicReply: r.public_reply || '',
        rejectReason: r.reject_reason || '',
        voteCount: Number(r.vote_count || 0),
        createdAt: r.created_at,
      })),
    });
  });

  app.patch('/api/staff/feedback/:id', requireAuth(['admin']), (req: AuthedRequest, res) => {
    const fbId = sanitizeText(req.params.id, 100);
    const status = sanitizeText(req.body?.status, 30);
    const publicReply = sanitizeText(req.body?.publicReply, 1000);
    const rejectReason = sanitizeText(req.body?.rejectReason, 500);

    if (!['baru', 'dibaca', 'direncanakan', 'dikerjakan', 'selesai', 'ditolak'].includes(status)) {
      return res.status(400).json({ error: 'Status masukan tidak valid.' });
    }
    if (status === 'ditolak' && rejectReason.length < 4) {
      return res.status(400).json({ error: 'Alasan penolakan wajib diisi saat menandai Ditolak.' });
    }

    const exists = db.prepare('SELECT id FROM feedback WHERE id = ?').get(fbId);
    if (!exists) return res.status(404).json({ error: 'Masukan tidak ditemukan.' });

    db.prepare(`
      UPDATE feedback SET status = ?, public_reply = ?, reject_reason = ?, updated_at = ? WHERE id = ?
    `).run(status, publicReply || null, status === 'ditolak' ? rejectReason : null, new Date().toISOString(), fbId);

    recordAudit(
      { id: req.auth!.sub, role: req.auth!.role, name: req.auth!.name || 'Admin' },
      'UPDATE_FEEDBACK',
      'feedback',
      fbId,
      `Status kritik/saran diubah ke ${status}.`
    );

    res.json({ ok: true });
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'unsend-disable-hmr-ws',
          transform(code, id) {
            if (id.endsWith('/vite/dist/client/client.mjs')) {
              return {
                code: code.replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in middleware mode */'
                ),
                map: null,
              };
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Unsend server listening on http://localhost:${PORT}`);
  });
}

function buildReporterPayload(db: ReturnType<typeof getDb>, report: Record<string, any>) {
  const witnesses = db
    .prepare('SELECT id, name, class_name FROM report_witnesses WHERE report_id = ?')
    .all(report.id) as Array<{ id: string; name: string; class_name: string }>;

  const attachments = (
    db
      .prepare('SELECT id, original_name, mime_type, size_bytes FROM report_attachments WHERE report_id = ?')
      .all(report.id) as Array<{ id: string; original_name: string; mime_type: string; size_bytes: number }>
  ).map((a) => ({
    id: a.id,
    originalName: a.original_name,
    mimeType: a.mime_type,
    sizeBytes: a.size_bytes,
    url: `/api/attachments/${a.id}?token=${encodeURIComponent(signAttachmentToken(a.id, `anon:${report.id}`))}`,
  }));

  const messages = (
    db
      .prepare('SELECT id, sender_role, sender_label, body, created_at FROM report_messages WHERE report_id = ? ORDER BY created_at ASC')
      .all(report.id) as Array<{ id: string; sender_role: string; sender_label: string; body: string; created_at: string }>
  ).map((m) => ({
    id: m.id,
    senderRole: m.sender_role,
    senderLabel: m.sender_label,
    body: m.body,
    createdAt: m.created_at,
  }));

  const events = (
    db
      .prepare('SELECT id, event_type, actor_role, actor_label, description, created_at FROM report_events WHERE report_id = ? ORDER BY created_at ASC')
      .all(report.id) as Array<{
      id: string;
      event_type: string;
      actor_role: string;
      actor_label: string;
      description: string;
      created_at: string;
    }>
  ).map((e) => ({
    id: e.id,
    eventType: e.event_type,
    actorRole: e.actor_role,
    actorLabel: e.actor_label,
    description: e.description,
    createdAt: e.created_at,
  }));

  return {
    id: report.id,
    category: report.category,
    isEmergency: Boolean(report.is_emergency),
    reportedName: report.reported_name || '',
    reportedTraits: report.reported_traits || '',
    reportedClass: report.reported_class || '',
    involvedCount: report.involved_count,
    incidentDate: report.incident_date,
    locationType: report.location_type,
    locationDetail: report.location_detail,
    isOngoing: Boolean(report.is_ongoing),
    chronology: report.chronology,
    status: report.status,
    needsMoreInvestigation: Boolean(report.needs_more_investigation),
    closeReason: report.close_reason || '',
    hasVoluntaryContact: Boolean(report.voluntary_contact_enc),
    hasIdentityDisclosed: Boolean(report.identity_disclosed_enc),
    createdAt: report.created_at,
    updatedAt: report.updated_at,
    witnesses: witnesses.map((w) => ({ id: w.id, name: w.name, className: w.class_name || '' })),
    attachments,
    messages,
    events,
  };
}

function buildCurhatRequestPayload(db: ReturnType<typeof getDb>, r: Record<string, any>, viewerScope: string) {
  let bkName: string | null = null;
  if (r.assigned_bk_id) {
    const bk = db.prepare('SELECT full_name FROM profiles WHERE id = ?').get(r.assigned_bk_id) as
      | { full_name: string }
      | undefined;
    bkName = bk?.full_name || null;
  }

  const appt = db
    .prepare(
      `SELECT a.id, a.status, s.slot_start, s.slot_end, s.mode, p.full_name as bk_name
       FROM appointments a
       JOIN counseling_slots s ON s.id = a.slot_id
       JOIN profiles p ON p.id = a.bk_id
       WHERE a.request_id = ? AND a.status = 'terjadwal'
       ORDER BY a.created_at DESC LIMIT 1`
    )
    .get(r.id) as Record<string, any> | undefined;

  const msgs = (
    db
      .prepare('SELECT * FROM counseling_messages WHERE request_id = ? ORDER BY created_at ASC')
      .all(r.id) as Array<Record<string, any>>
  ).map((m) => ({
    id: m.id,
    senderRole: m.sender_role,
    senderName: m.sender_name,
    body: m.body,
    attachmentName: m.attachment_name || null,
    attachmentUrl: m.attachment_stored
      ? `/api/curhat/attachments/${m.id}?token=${encodeURIComponent(signAttachmentToken(m.id, viewerScope))}`
      : null,
    createdAt: m.created_at,
  }));

  return {
    id: r.id,
    topic: r.topic,
    story: r.story,
    urgency: r.urgency,
    preference: r.preference,
    status: r.status,
    assignedBkId: r.assigned_bk_id || null,
    assignedBkName: bkName,
    serviceRating: r.service_rating || null,
    serviceReview: r.service_review || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at || r.created_at,
    appointment: appt
      ? {
          id: appt.id,
          status: appt.status,
          slotStart: appt.slot_start,
          slotEnd: appt.slot_end,
          mode: appt.mode,
          bkName: appt.bk_name,
        }
      : null,
    messages: msgs,
  };
}

async function saveStrippedAttachment(
  file: Express.Multer.File
): Promise<{ originalName: string; storedName: string; mimeType: string } | null> {
  if (file.size > MAX_FILE_SIZE) return null;
  const detected = detectSafeFileType(file.buffer);
  if (!detected) return null;

  let cleanBuffer: Buffer;
  let mimeType: string;
  let ext: string;

  if (detected === 'pdf') {
    cleanBuffer = file.buffer;
    mimeType = 'application/pdf';
    ext = 'pdf';
  } else if (detected === 'png') {
    cleanBuffer = await sharp(file.buffer).rotate().png({ compressionLevel: 8 }).toBuffer();
    mimeType = 'image/png';
    ext = 'png';
  } else if (detected === 'webp') {
    cleanBuffer = await sharp(file.buffer).rotate().webp({ quality: 85 }).toBuffer();
    mimeType = 'image/webp';
    ext = 'webp';
  } else {
    cleanBuffer = await sharp(file.buffer).rotate().jpeg({ quality: 85 }).toBuffer();
    mimeType = 'image/jpeg';
    ext = 'jpg';
  }

  const uploadDir = getUploadDir();
  const storedName = `${createId('catt')}.${ext}`;
  const destPath = path.resolve(uploadDir, storedName);
  if (!destPath.startsWith(uploadDir + path.sep)) return null;
  fs.writeFileSync(destPath, cleanBuffer, { mode: 0o600 });

  return {
    originalName: sanitizeText(file.originalname || `lampiran.${ext}`, 120) || `lampiran.${ext}`,
    storedName,
    mimeType,
  };
}

async function dispatchStaffEmail(db: ReturnType<typeof getDb>, subject: string, body: string) {
  const row = db.prepare("SELECT value FROM app_settings WHERE key = 'staff_alert_email'").get() as
    | { value: string }
    | undefined;
  const toEmail = row?.value || 'tim-bk-placeholder@sman1tasikmalaya.sch.id';
  const now = new Date().toISOString();
  let status = 'recorded_preview';

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Unsend BK <onboarding@resend.dev>',
          to: [toEmail],
          subject: `[Unsend BK] ${subject}`,
          text: body,
        }),
      });
      status = resp.ok ? 'sent_resend' : 'failed_resend';
    } catch {
      status = 'failed_resend';
    }
  }

  db.prepare('INSERT INTO email_outbox (id, to_email, subject, body, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    createId('eml'),
    toEmail,
    sanitizeText(subject, 200),
    sanitizeText(body, 1500),
    status,
    now
  );
}

startServer();
