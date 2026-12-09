import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  encryptSensitive,
  hashAccessCodeLookup,
  hashSecret,
  normalizeReportedTargetKey,
} from './crypto.ts';

const DATA_DIR = path.resolve(process.cwd(), '.unsend-data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'unsend.db');

export function getUploadDir(): string {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true, mode: 0o700 });
  }
  return UPLOAD_DIR;
}

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  getUploadDir();

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  initializeSchema(db);
  seedDatabaseIfEmpty(db);

  dbInstance = db;
  return db;
}

function initializeSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      identifier TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      class_name TEXT,
      role TEXT NOT NULL CHECK (role IN ('student', 'operator', 'bk', 'admin', 'principal')),
      verified INTEGER NOT NULL DEFAULT 0,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- STRICTLY NO user_id, NO ip_address, NO user_agent, NO fingerprint
    CREATE TABLE IF NOT EXISTS anon_reports (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      is_emergency INTEGER NOT NULL DEFAULT 0,
      reported_name TEXT,
      reported_traits TEXT,
      reported_key TEXT,
      reported_class TEXT,
      involved_count INTEGER NOT NULL DEFAULT 1,
      incident_date TEXT NOT NULL,
      location_type TEXT NOT NULL CHECK (location_type IN ('dalam_sekolah', 'luar_sekolah', 'online')),
      location_detail TEXT NOT NULL,
      is_ongoing INTEGER NOT NULL DEFAULT 0,
      chronology TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'sedang' CHECK (severity IN ('rendah', 'sedang', 'tinggi', 'darurat')),
      status TEXT NOT NULL DEFAULT 'diterima' CHECK (status IN (
        'diterima', 'ditinjau_operator', 'diteruskan_bk', 'verifikasi', 'ditangani', 'selesai', 'dirujuk', 'ditutup'
      )),
      needs_more_investigation INTEGER NOT NULL DEFAULT 0,
      suspected_prank INTEGER NOT NULL DEFAULT 0,
      prank_reason TEXT,
      close_reason TEXT,
      assigned_bk_id TEXT,
      access_code_hash TEXT NOT NULL UNIQUE,
      pin_hash TEXT NOT NULL,
      voluntary_contact_enc TEXT,
      identity_disclosed_enc TEXT,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS report_witnesses (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES anon_reports(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      class_name TEXT,
      contact TEXT
    );

    CREATE TABLE IF NOT EXISTS report_attachments (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES anon_reports(id) ON DELETE CASCADE,
      stored_name TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS report_messages (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES anon_reports(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('reporter', 'operator', 'bk')),
      sender_label TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS report_events (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES anon_reports(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      actor_label TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Tabel Fase 2: Jalur B (Curhat ke BK), Penjadwalan, Notifikasi & Rating
    CREATE TABLE IF NOT EXISTS counseling_requests (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id),
      topic TEXT NOT NULL,
      story TEXT NOT NULL,
      urgency TEXT NOT NULL,
      preference TEXT NOT NULL,
      assigned_bk_id TEXT,
      status TEXT NOT NULL DEFAULT 'menunggu',
      service_rating INTEGER,
      service_review TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS counseling_slots (
      id TEXT PRIMARY KEY,
      bk_id TEXT NOT NULL REFERENCES profiles(id),
      slot_start TEXT NOT NULL,
      slot_end TEXT NOT NULL,
      mode TEXT NOT NULL,
      is_booked INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES counseling_requests(id),
      slot_id TEXT NOT NULL REFERENCES counseling_slots(id),
      student_id TEXT NOT NULL REFERENCES profiles(id),
      bk_id TEXT NOT NULL REFERENCES profiles(id),
      status TEXT NOT NULL DEFAULT 'terjadwal',
      reminder_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS counseling_messages (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES counseling_requests(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'bk')),
      sender_name TEXT NOT NULL,
      body TEXT NOT NULL,
      attachment_name TEXT,
      attachment_stored TEXT,
      attachment_mime TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_id TEXT NOT NULL,
      recipient_role TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_type TEXT,
      link_id TEXT,
      is_urgent INTEGER NOT NULL DEFAULT 0,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_outbox (
      id TEXT PRIMARY KEY,
      to_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS counseling_notes (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES anon_reports(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES profiles(id),
      note_enc TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS referrals (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES anon_reports(id) ON DELETE CASCADE,
      target_party TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_by TEXT NOT NULL REFERENCES profiles(id),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('kritik', 'saran', 'bug', 'ide_fitur')),
      category TEXT NOT NULL CHECK (category IN ('tampilan', 'kemudahan', 'keamanan', 'fitur', 'layanan_bk')),
      message TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      author_name TEXT,
      author_contact TEXT,
      status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'dibaca', 'direncanakan', 'dikerjakan', 'selesai', 'ditolak')),
      public_reply TEXT,
      reject_reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback_votes (
      id TEXT PRIMARY KEY,
      feedback_id TEXT NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
      device_token TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe column upgrades for pre-existing Fase 1 databases
  const reqCols = db.prepare('PRAGMA table_info(counseling_requests)').all() as Array<{ name: string }>;
  const reqColNames = new Set(reqCols.map((c) => c.name));
  if (!reqColNames.has('service_rating')) {
    db.exec('ALTER TABLE counseling_requests ADD COLUMN service_rating INTEGER');
  }
  if (!reqColNames.has('service_review')) {
    db.exec('ALTER TABLE counseling_requests ADD COLUMN service_review TEXT');
  }
  if (!reqColNames.has('updated_at')) {
    db.exec('ALTER TABLE counseling_requests ADD COLUMN updated_at TEXT');
  }

  const apptCols = db.prepare('PRAGMA table_info(appointments)').all() as Array<{ name: string }>;
  if (!new Set(apptCols.map((c) => c.name)).has('reminder_sent')) {
    db.exec('ALTER TABLE appointments ADD COLUMN reminder_sent INTEGER NOT NULL DEFAULT 0');
  }

  const profCols = db.prepare('PRAGMA table_info(profiles)').all() as Array<{ name: string }>;
  const profColNames = new Set(profCols.map((c) => c.name));
  if (!profColNames.has('two_factor_enabled')) {
    db.exec('ALTER TABLE profiles ADD COLUMN two_factor_enabled INTEGER NOT NULL DEFAULT 0');
  }
  if (!profColNames.has('two_factor_secret_enc')) {
    db.exec('ALTER TABLE profiles ADD COLUMN two_factor_secret_enc TEXT');
  }

  const repCols = db.prepare('PRAGMA table_info(anon_reports)').all() as Array<{ name: string }>;
  if (!new Set(repCols.map((c) => c.name)).has('archived_at')) {
    db.exec('ALTER TABLE anon_reports ADD COLUMN archived_at TEXT');
  }

  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_feedback_votes_unique ON feedback_votes(feedback_id, device_token)'
  );

  ensureFase2Defaults(db);
  ensureFase3Defaults(db);
}

function ensureFase3Defaults(db: Database.Database) {
  db.prepare(`INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`).run(
    'retention_archive_days',
    '180',
    nowWibIso()
  );
  db.prepare(`INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`).run(
    'retention_delete_days',
    '365',
    nowWibIso()
  );
  db.prepare(`INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`).run(
    'require_staff_2fa',
    'false',
    nowWibIso()
  );

  const voteCount = (db.prepare('SELECT COUNT(*) as c FROM feedback_votes').get() as { c: number }).c;
  const fbCount = (db.prepare('SELECT COUNT(*) as c FROM feedback').get() as { c: number }).c;
  if (fbCount > 0 && voteCount === 0) {
    const insVote = db.prepare(
      'INSERT OR IGNORE INTO feedback_votes (id, feedback_id, device_token, created_at) VALUES (?, ?, ?, ?)'
    );
    insVote.run('fbv-demo-1', 'fb-demo-1', 'seed-device-1', nowWibIso(-2000));
    insVote.run('fbv-demo-2', 'fb-demo-1', 'seed-device-2', nowWibIso(-1900));
    insVote.run('fbv-demo-3', 'fb-demo-2', 'seed-device-1', nowWibIso(-800));
  }
}

function ensureFase2Defaults(db: Database.Database) {
  const defaultKeywords = JSON.stringify([
    'bunuh diri',
    'menyakiti diri',
    'melukai diri',
    'sayat',
    'senjata tajam',
    'pisau',
    'celurit',
    'perkosa',
    'pencabulan',
    'kekerasan seksual',
    'ancam bunuh',
  ]);
  db.prepare(`INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`).run(
    'emergency_keywords',
    defaultKeywords,
    nowWibIso()
  );
  db.prepare(`INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`).run(
    'staff_alert_email',
    'tim-bk-placeholder@sman1tasikmalaya.sch.id',
    nowWibIso()
  );

  // Seed counseling slots for demo if none exist yet and profiles exist
  const profileCount = (db.prepare('SELECT COUNT(*) as c FROM profiles').get() as { c: number }).c;
  const slotCount = (db.prepare('SELECT COUNT(*) as c FROM counseling_slots').get() as { c: number }).c;
  if (profileCount > 0 && slotCount === 0) {
    const tomorrow = new Date(Date.now() + 24 * 3600_000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 48 * 3600_000).toISOString().slice(0, 10);
    const insSlot = db.prepare(
      'INSERT INTO counseling_slots (id, bk_id, slot_start, slot_end, mode, is_booked) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insSlot.run('slot-demo-1', 'prof-bk-1', `${tomorrow}T09:00:00+07:00`, `${tomorrow}T09:45:00+07:00`, 'tatap_muka', 0);
    insSlot.run('slot-demo-2', 'prof-bk-1', `${tomorrow}T13:30:00+07:00`, `${tomorrow}T14:15:00+07:00`, 'chat_daring', 0);
    insSlot.run('slot-demo-3', 'prof-bk-2', `${dayAfter}T10:00:00+07:00`, `${dayAfter}T10:45:00+07:00`, 'tatap_muka', 0);
    insSlot.run('slot-demo-4', 'prof-bk-2', `${dayAfter}T14:00:00+07:00`, `${dayAfter}T14:45:00+07:00`, 'chat_daring', 0);
  }
}

function nowWibIso(offsetMinutes = 0): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function seedDatabaseIfEmpty(db: Database.Database) {
  const existingProfiles = db.prepare('SELECT COUNT(*) as count FROM profiles').get() as { count: number };
  if (existingProfiles.count > 0) return;

  const demoPassHash = hashSecret('UnsendDemo2026!');

  const profiles = [
    {
      id: 'prof-op-1',
      identifier: 'operator01',
      full_name: 'Ibu Maya Lestari (Demo Operator)',
      class_name: 'Staf Kesiswaan',
      role: 'operator',
      verified: 1,
    },
    {
      id: 'prof-bk-1',
      identifier: 'bk01',
      full_name: 'Bpk. Hendra Kusuma, S.Pd. (Demo BK)',
      class_name: 'Guru BK',
      role: 'bk',
      verified: 1,
    },
    {
      id: 'prof-bk-2',
      identifier: 'bk02',
      full_name: 'Ibu Ratna Sari, M.Pd. (Demo BK)',
      class_name: 'Guru BK',
      role: 'bk',
      verified: 1,
    },
    {
      id: 'prof-adm-1',
      identifier: 'admin01',
      full_name: 'Wakasek Kesiswaan / Admin (Demo)',
      class_name: 'Manajemen Sekolah',
      role: 'admin',
      verified: 1,
    },
    {
      id: 'prof-kepsek-1',
      identifier: 'kepsek01',
      full_name: 'Kepala Sekolah (Demo Agregat)',
      class_name: 'Pimpinan Sekolah',
      role: 'principal',
      verified: 1,
    },
    {
      id: 'prof-stu-1',
      identifier: '24251099',
      full_name: 'Nadia Putri (Siswa Fiktif)',
      class_name: 'XI-F2',
      role: 'student',
      verified: 1,
    },
  ];

  const insertProfile = db.prepare(`
    INSERT INTO profiles (id, identifier, full_name, class_name, role, verified, password_hash, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of profiles) {
    insertProfile.run(p.id, p.identifier, p.full_name, p.class_name, p.role, p.verified, demoPassHash, nowWibIso(-4000));
  }

  // Seed 3 clearly fictional anonymous reports
  const insertReport = db.prepare(`
    INSERT INTO anon_reports (
      id, category, is_emergency, reported_name, reported_traits, reported_key, reported_class,
      involved_count, incident_date, location_type, location_detail, is_ongoing, chronology,
      severity, status, needs_more_investigation, suspected_prank, assigned_bk_id,
      access_code_hash, pin_hash, voluntary_contact_enc, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertWitness = db.prepare(`
    INSERT INTO report_witnesses (id, report_id, name, class_name, contact) VALUES (?, ?, ?, ?, ?)
  `);
  const insertMsg = db.prepare(`
    INSERT INTO report_messages (id, report_id, sender_role, sender_label, body, created_at) VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertEvent = db.prepare(`
    INSERT INTO report_events (id, report_id, event_type, actor_role, actor_label, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Dummy Report 1: Demo ticket UNS-DEMO-1001, PIN 123456
  const rep1Id = 'rep-demo-1';
  insertReport.run(
    rep1Id,
    'Perundungan Verbal / Siber',
    0,
    'Raka Fiktif (Contoh)',
    'Sering memakai jaket parasut biru saat jam istirahat',
    normalizeReportedTargetKey('Raka Fiktif'),
    'XI-F9',
    2,
    '2026-12-06',
    'online',
    'Grup chat angkatan dan koridor lantai 2',
    1,
    'Sejak minggu lalu ada pesan ejekan berulang di grup chat yang menyebarkan foto editan teman sekelas sehingga korban takut masuk kelas.',
    'tinggi',
    'diteruskan_bk',
    0,
    0,
    'prof-bk-1',
    hashAccessCodeLookup('UNS-DEMO-1001'),
    hashSecret('123456'),
    encryptSensitive(''),
    nowWibIso(-1440),
    nowWibIso(-360)
  );
  insertWitness.run('wit-demo-1', rep1Id, 'Dina Fiktif (Saksi Contoh)', 'XI-F3', '');
  insertEvent.run('evt-1a', rep1Id, 'submitted', 'reporter', 'Pelapor Anonim', 'Laporan diterima sistem melalui Jalur A (Anonim).', nowWibIso(-1440));
  insertEvent.run('evt-1b', rep1Id, 'operator_review', 'operator', 'Operator Sekolah', 'Laporan ditinjau Operator, tingkat keparahan ditetapkan Tinggi.', nowWibIso(-1200));
  insertEvent.run('evt-1c', rep1Id, 'forwarded', 'operator', 'Operator Sekolah', 'Laporan diteruskan ke Guru BK (Bpk. Hendra Kusuma, S.Pd.).', nowWibIso(-360));
  insertMsg.run('msg-1a', rep1Id, 'operator', 'Operator', 'Terima kasih sudah berani bercerita. Kami telah meneruskan laporan ini ke Guru BK tanpa mengetahui identitasmu.', nowWibIso(-1180));
  insertMsg.run('msg-1b', rep1Id, 'bk', 'Guru BK', 'Halo, saya Pak Hendra dari BK. Apakah kejadian di grup chat tersebut masih berlangsung hari ini? Kamu bisa membalas di sini kapan saja.', nowWibIso(-300));

  // Dummy Report 2: Emergency priority, no witnesses yet ("Butuh penelusuran tambahan"), duplicate target pattern demo
  const rep2Id = 'rep-demo-2';
  insertReport.run(
    rep2Id,
    'Pemalakan & Ancaman',
    1,
    'Raka Fiktif (Contoh)',
    'Tinggi sekitar 172 cm, membawa tas selempang hitam',
    normalizeReportedTargetKey('Raka Fiktif'),
    'XI-F9',
    1,
    '2026-12-08',
    'dalam_sekolah',
    'Area parkir belakang dekat gerbang timur',
    1,
    'Diminta sejumlah uang paksa sepulang sekolah disertai ancaman akan dicegat lagi besok bila tidak menurut.',
    'darurat',
    'diterima',
    1,
    0,
    null,
    hashAccessCodeLookup('UNS-DEMO-2002'),
    hashSecret('654321'),
    encryptSensitive(''),
    nowWibIso(-90),
    nowWibIso(-90)
  );
  insertEvent.run('evt-2a', rep2Id, 'submitted', 'reporter', 'Pelapor Anonim', 'Laporan Darurat diterima tanpa saksi (ditandai Butuh penelusuran tambahan).', nowWibIso(-90));

  // Dummy Report 3: In progress by BK with private counseling note
  const rep3Id = 'rep-demo-3';
  insertReport.run(
    rep3Id,
    'Perundungan Sosial / Pengucilan',
    0,
    'Ciri: Siswa berambut pendek berkacamata di kelas X-E4',
    'Sering berada di kantin pojok kanan',
    normalizeReportedTargetKey('Siswa X-E4 berkacamata'),
    'X-E4',
    3,
    '2026-12-04',
    'dalam_sekolah',
    'Kantin sekolah dan ruang kelas X-E4',
    0,
    'Seorang siswa baru dikucilkan dan tasnya disembunyikan beberapa kali oleh sekelompok teman sekelasnya.',
    'sedang',
    'ditangani',
    0,
    0,
    'prof-bk-1',
    hashAccessCodeLookup('UNS-DEMO-3003'),
    hashSecret('112233'),
    encryptSensitive(''),
    nowWibIso(-2880),
    nowWibIso(-720)
  );
  insertWitness.run('wit-demo-3', rep3Id, 'Bagas Fiktif (Saksi Contoh)', 'X-E4', '');
  insertEvent.run('evt-3a', rep3Id, 'submitted', 'reporter', 'Pelapor Anonim', 'Laporan diterima sistem.', nowWibIso(-2880));
  insertEvent.run('evt-3b', rep3Id, 'forwarded', 'operator', 'Operator Sekolah', 'Diteruskan ke Guru BK.', nowWibIso(-2400));
  insertEvent.run('evt-3c', rep3Id, 'status_change', 'bk', 'Guru BK', 'Status diubah menjadi Verifikasi lalu Ditangani melalui pendekatan pemulihan.', nowWibIso(-720));

  db.prepare(`
    INSERT INTO counseling_notes (id, report_id, author_id, note_enc, created_at) VALUES (?, ?, ?, ?, ?)
  `).run(
    'note-demo-1',
    rep3Id,
    'prof-bk-1',
    encryptSensitive('Catatan privat Guru BK: Telah dilakukan observasi awal dengan wali kelas X-E4 secara persuasif tanpa menyebut nama pelapor. Pendampingan restoratif dijadwalkan minggu ini.'),
    nowWibIso(-700)
  );

  // Seed Kritik & Saran
  const insertFeedback = db.prepare(`
    INSERT INTO feedback (id, type, category, message, rating, author_name, author_contact, status, public_reply, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertFeedback.run(
    'fb-demo-1',
    'saran',
    'keamanan',
    'Tolong pastikan siswa tetap bisa mengecek laporan dari HP tanpa harus mengunduh aplikasi tambahan supaya tidak ketahuan di layar HP.',
    5,
    'Anonim',
    '',
    'selesai',
    'Terima kasih atas masukannya. Unsend dirancang sebagai web mobile-first sehingga dapat diakses langsung lewat browser tanpa jejak aplikasi terpasang.',
    nowWibIso(-4200),
    nowWibIso(-2100)
  );
  insertFeedback.run(
    'fb-demo-2',
    'ide_fitur',
    'layanan_bk',
    'Akan sangat membantu kalau di halaman depan ada jadwal kosong guru BK untuk konseling tatap muka yang bersifat rahasia.',
    5,
    'Siswa Kelas XI (Fiktif)',
    '',
    'direncanakan',
    'Ide yang sangat baik! Fitur booking jadwal konseling Jalur B sudah masuk daftar pengembangan Fase 2.',
    nowWibIso(-1800),
    nowWibIso(-900)
  );
  insertFeedback.run(
    'fb-demo-3',
    'kritik',
    'tampilan',
    'Tulisan tombol di formulir langkah terakhir akan lebih nyaman jika dibuat lebih besar untuk layar HP kecil.',
    4,
    'Anonim',
    '',
    'dibaca',
    null,
    nowWibIso(-400),
    nowWibIso(-200)
  );

  // Seed Audit Log entries
  db.prepare(`
    INSERT INTO audit_logs (id, actor_id, actor_role, actor_name, action, target_type, target_id, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'aud-demo-1',
    'prof-op-1',
    'operator',
    'Ibu Maya Lestari (Demo Operator)',
    'FORWARD_TO_BK',
    'anon_report',
    rep1Id,
    'Meneruskan laporan ke Guru BK (prof-bk-1) dengan tingkat keparahan Tinggi.',
    nowWibIso(-360)
  );

  // Seed app_settings (with clear placeholders)
  const settings: Record<string, string> = {
    school_name: 'SMA Negeri 1 Tasikmalaya',
    school_address: 'Jl. Rumah Sakit Umum No. 28, Empangsari, Kec. Tawang, Kota Tasikmalaya, Jawa Barat',
    bk_hours: 'Senin – Jumat, 07.30 – 15.00 WIB',
    bk_room: 'Ruang Bimbingan Konseling (Lantai 1, Sayap Timur)',
    bk_whatsapp: '6280000000000',
    bk_email: 'bk-placeholder@sman1tasikmalaya.sch.id',
    emergency_contacts: JSON.stringify([
      { label: 'Layanan Darurat Nasional', number: '112 (Placeholder)' },
      { label: 'Layanan SAPA KemenPPPA', number: '129 (Placeholder)' },
      { label: 'Petugas Siaga Sekolah (Placeholder)', number: '0800-0000-0000' },
    ]),
    reply_templates: JSON.stringify([
      'Terima kasih sudah berani bercerita di Unsend. Identitasmu aman dan laporan ini sedang kami pelajari dengan hati-hati.',
      'Kami memerlukan sedikit detail tambahan terkait lokasi atau waktu kejadian agar tim BK bisa menelusuri lebih akurat.',
      'Laporan telah diteruskan ke Guru BK untuk pendampingan pemulihan. Kamu dapat memantau perkembangannya di sini.',
    ]),
  };
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`);
  for (const [k, v] of Object.entries(settings)) {
    insertSetting.run(k, v, nowWibIso(-4000));
  }

  // Ensure Fase 2 defaults exist after initial profile seed
  ensureFase2Defaults(db);

  // Seed 1 urgent in-app notification for Operator & BK for the demo emergency report
  db.prepare(`
    INSERT INTO notifications (id, recipient_id, recipient_role, title, body, link_type, link_id, is_urgent, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'notif-demo-1',
    'prof-op-1',
    'operator',
    'Laporan Darurat Baru Masuk',
    'Kategori: Pemalakan & Ancaman. Memerlukan peninjauan segera.',
    'anon_report',
    rep2Id,
    1,
    0,
    nowWibIso(-89)
  );
}

export function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}
