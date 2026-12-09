import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Lock,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppRoute, PublicSchoolInfo, WitnessItem } from '../types.ts';
import { MaungEyesAwaken, MaungEyesLoader } from './MaungMotifs.tsx';
import { ErrorNotice, PageHeader, useToast } from './UiPrimitives.tsx';

interface AnonReportWizardProps {
  schoolInfo: PublicSchoolInfo | null;
  onNavigate: (route: AppRoute) => void;
  onOpenTicket: (prefillCode: string) => void;
}

const DRAFT_STORAGE_KEY = 'unsend_anon_draft_v1';

const CATEGORIES = [
  'Perundungan Fisik',
  'Perundungan Verbal / Siber',
  'Perundungan Sosial / Pengucilan',
  'Pemalakan & Ancaman',
  'Pelecehan / Kekerasan Seksual',
  'Diskriminasi',
  'Penyalahgunaan Zat',
  'Lainnya',
];

interface DraftState {
  step: number;
  category: string;
  isEmergency: boolean;
  reportedName: string;
  reportedTraits: string;
  reportedClass: string;
  involvedCount: number;
  incidentDate: string;
  locationType: 'dalam_sekolah' | 'luar_sekolah' | 'online';
  locationDetail: string;
  isOngoing: boolean;
  chronology: string;
  noWitnessYet: boolean;
  witnesses: WitnessItem[];
}

const DEFAULT_DRAFT: DraftState = {
  step: 1,
  category: '',
  isEmergency: false,
  reportedName: '',
  reportedTraits: '',
  reportedClass: '',
  involvedCount: 1,
  incidentDate: new Date().toISOString().slice(0, 10),
  locationType: 'dalam_sekolah',
  locationDetail: '',
  isOngoing: false,
  chronology: '',
  noWitnessYet: false,
  witnesses: [{ name: '', className: '', contact: '' }],
};

export const AnonReportWizard: React.FC<AnonReportWizardProps> = ({
  schoolInfo,
  onNavigate,
  onOpenTicket,
}) => {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<DraftState>(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_DRAFT, ...JSON.parse(saved) };
      }
    } catch {
      // ignore invalid storage
    }
    return DEFAULT_DRAFT;
  });

  const [files, setFiles] = useState<File[]>([]);
  const [honestyAccepted, setHonestyAccepted] = useState(false);
  const [humanVerified, setHumanVerified] = useState(false);
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    ticketCode: string;
    isEmergency: boolean;
    needsMoreInvestigation: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (submittedResult) return;
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage quota errors
    }
  }, [draft, submittedResult]);

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setDraft(DEFAULT_DRAFT);
    setFiles([]);
    setHonestyAccepted(false);
    setHumanVerified(false);
    setPin('');
    setPinConfirm('');
    setErrorMsg('');
    showToast('Draf laporan dibersihkan dari perangkat.', 'info');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    const combined = [...files, ...selected].slice(0, 3);
    for (const f of combined) {
      if (f.size > 5 * 1024 * 1024) {
        setErrorMsg(`Berkas "${f.name}" melebihi batas 5 MB.`);
        return;
      }
      if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(f.type)) {
        setErrorMsg(`Format "${f.name}" harus JPG, PNG, WebP, atau PDF.`);
        return;
      }
    }
    setErrorMsg('');
    setFiles(combined);
  };

  const validateStep = (targetStep: number): boolean => {
    setErrorMsg('');
    if (draft.step === 1 && targetStep > 1) {
      if (!draft.category) {
        setErrorMsg('Pilih jenis masalah terlebih dahulu.');
        return false;
      }
    }
    if (draft.step === 2 && targetStep > 2) {
      if (!draft.reportedName.trim() && !draft.reportedTraits.trim()) {
        setErrorMsg('Isi minimal nama atau ciri-ciri pihak yang dilaporkan.');
        return false;
      }
    }
    if (draft.step === 3 && targetStep > 3) {
      if (!draft.incidentDate || !draft.locationDetail.trim()) {
        setErrorMsg('Lengkapi perkiraan tanggal dan tempat kejadian.');
        return false;
      }
      if (draft.chronology.trim().length < 15) {
        setErrorMsg('Tuliskan kronologi minimal 15 karakter agar tim BK bisa memahami situasinya.');
        return false;
      }
    }
    return true;
  };

  const goStep = (next: number) => {
    if (next > draft.step && !validateStep(next)) return;
    setDraft((prev) => ({ ...prev, step: next }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!draft.noWitnessYet) {
      const validWitnesses = draft.witnesses.filter((w) => w.name.trim().length > 0);
      if (validWitnesses.length === 0) {
        setErrorMsg('Isi minimal satu saksi atau pilih "Aku belum punya saksi".');
        return;
      }
    }
    if (!honestyAccepted) {
      setErrorMsg('Centang pernyataan kejujuran sebelum mengirim laporan.');
      return;
    }
    if (!humanVerified) {
      setErrorMsg('Selesaikan verifikasi keamanan anti-spam terlebih dahulu.');
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setErrorMsg('Buat PIN berupa tepat 6 angka.');
      return;
    }
    if (pin !== pinConfirm) {
      setErrorMsg('Konfirmasi PIN 6 angka tidak sama.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', draft.category);
      fd.append('isEmergency', String(draft.isEmergency));
      fd.append('reportedName', draft.reportedName);
      fd.append('reportedTraits', draft.reportedTraits);
      fd.append('reportedClass', draft.reportedClass);
      fd.append('involvedCount', String(draft.involvedCount));
      fd.append('incidentDate', draft.incidentDate);
      fd.append('locationType', draft.locationType);
      fd.append('locationDetail', draft.locationDetail);
      fd.append('isOngoing', String(draft.isOngoing));
      fd.append('chronology', draft.chronology);
      fd.append('noWitnessYet', String(draft.noWitnessYet));
      fd.append(
        'witnesses',
        JSON.stringify(draft.witnesses.filter((w) => w.name.trim().length > 0))
      );
      fd.append('honestyAccepted', 'true');
      fd.append('humanToken', 'local-preview-verified');
      fd.append('pin', pin);
      for (const f of files) {
        fd.append('attachments', f);
      }

      const res = await fetch('/api/anon/reports', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal mengirim laporan.');
        return;
      }

      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setSubmittedResult({
        ticketCode: data.ticketCode,
        isEmergency: data.isEmergency,
        needsMoreInvestigation: data.needsMoreInvestigation,
      });
    } catch {
      setErrorMsg('Koneksi terputus saat mengirim laporan. Drafmu masih tersimpan di perangkat.');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadTicketImage = () => {
    if (!submittedResult) return;
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#1C1B19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#FAF7F0';
    ctx.fillRect(24, 24, canvas.width - 48, canvas.height - 48);

    ctx.fillStyle = '#C8892B';
    ctx.beginPath();
    ctx.arc(68, 72, 7, 0, Math.PI * 2);
    ctx.arc(90, 72, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1C1B19';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('Unsend · Layanan BK Sekolah Maung SMAN 1 Tasikmalaya', 112, 80);

    ctx.fillStyle = '#6B665E';
    ctx.font = '17px sans-serif';
    ctx.fillText('Kode Tiket Laporan Anonim (simpan bersama PIN 6 angka milikmu):', 56, 134);

    ctx.fillStyle = '#1C1B19';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(submittedResult.ticketCode, 56, 206);

    ctx.fillStyle = '#4C4841';
    ctx.font = '16px sans-serif';
    ctx.fillText('Gunakan kode ini di halaman Cek Laporan untuk memantau status dan chat BK.', 56, 272);
    ctx.fillText('Kami tidak dapat memulihkan kode atau PIN karena kami tidak tahu siapa kamu.', 56, 302);

    const link = document.createElement('a');
    link.download = `tiket-unsend-${submittedResult.ticketCode}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const copyTicket = async () => {
    if (!submittedResult) return;
    try {
      await navigator.clipboard.writeText(submittedResult.ticketCode);
      setCopied(true);
      showToast('Kode Tiket disalin ke papan klip.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignore
    }
  };

  if (submittedResult) {
    return (
      <div className="pb-20 md:pb-14">
        <PageHeader
          eyebrow="Jalur A · Terkirim Aman"
          title="Laporanmu sudah kami terima"
          description="Simpan Kode Tiket dan PIN 6 angka milikmu untuk memantau perkembangan serta chat dua arah secara anonim."
          breadcrumbs={[
            { label: 'Lapor Anonim', route: 'lapor' },
            { label: 'Kode Tiket' },
          ]}
          onNavigate={onNavigate}
        />

        <div className="site-container py-8 sm:py-12 max-w-2xl mx-auto">
          <div className="maung-card p-6 sm:p-10 space-y-6 maung-fade-up">
            <div className="flex flex-col items-start gap-3">
              <MaungEyesAwaken className="w-12 h-6" />
              <div className="flex items-center gap-2.5 text-[var(--sage-text)]">
                <CheckCircle2 className="w-6 h-6 shrink-0" strokeWidth={1.75} />
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Laporanmu sudah kami terima. Kamu tidak sendirian.
                </h2>
              </div>
            </div>

          <div className="rounded-[16px] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-6 text-center space-y-2 maung-fade-up">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Kode Tiket Laporanmu
            </p>
            <p className="font-mono-tabular text-2xl sm:text-3xl font-bold tracking-wider text-[var(--text-primary)]">
              {submittedResult.ticketCode}
            </p>
          </div>

          <div className="rounded-[16px] bg-[var(--brand-soft)] border border-[var(--border-subtle)] p-4 text-sm text-[var(--text-primary)] leading-relaxed">
            <strong>Penting:</strong> Simpan kode dan PIN ini. Kami tidak bisa memulihkannya
            karena kami memang tidak tahu siapa kamu.
          </div>

          {submittedResult.isEmergency && (
            <div className="rounded-[16px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-5 space-y-2.5 text-sm text-[var(--danger-text)]">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={1.75} />
                <span>Dukungan Mode Darurat Aktif</span>
              </div>
              <p className="leading-relaxed">
                Laporanmu ditandai <strong>Darurat</strong> dan notifikasi segera telah dikirim ke
                Operator & Guru BK. Jika kamu atau temanmu sedang membutuhkan bantuan langsung saat
                ini, hubungi orang dewasa terpercaya atau layanan dukungan berikut:
              </p>
              <ul className="space-y-1 text-xs font-mono-tabular">
                {(schoolInfo?.emergencyContacts || []).map((c) => (
                  <li key={c.label}>
                    • {c.label}: {c.number}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {submittedResult.needsMoreInvestigation && (
            <p className="text-sm text-[var(--text-secondary)]">
              Catatan: Karena belum ada saksi yang dicantumkan, laporanmu tetap diterima dan diberi
              tanda <strong>Butuh penelusuran tambahan</strong> untuk tim BK.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={copyTicket}
              className="min-h-[48px] px-4 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-muted)] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-[var(--sage-text)]" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Kode Disalin' : 'Salin Kode Tiket'}</span>
            </button>
            <button
              type="button"
              onClick={downloadTicketImage}
              className="min-h-[48px] px-4 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-muted)] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Gambar Kode</span>
            </button>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => onOpenTicket(submittedResult.ticketCode)}
              className="flex-1 min-h-[48px] px-5 rounded-[14px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-semibold text-sm transition-colors cursor-pointer"
            >
              Buka Cek Laporan Sekarang
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="min-h-[48px] px-5 rounded-[14px] border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)] font-medium text-sm transition-colors cursor-pointer"
            >
              Kembali ke Beranda
            </button>
          </div>
          </div>
        </div>
      </div>
    );
  }

  const STEP_LABELS = ['Masalah', 'Terlapor', 'Kejadian', 'Saksi & PIN'];

  return (
    <div className="pb-20 md:pb-14">
      <PageHeader
        eyebrow={`Jalur A · Lapor Anonim · Langkah ${draft.step} dari 4`}
        title="Buat Laporan Tanpa Nama"
        description="Ceritakan kejadian dengan tenang tanpa perlu masuk akun atau menuliskan identitas dirimu."
        breadcrumbs={[{ label: 'Lapor Anonim' }]}
        onNavigate={onNavigate}
        rightSlot={
          <button
            type="button"
            onClick={clearDraft}
            className="min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--danger-text)] transition-colors cursor-pointer"
          >
            Hapus Draf
          </button>
        }
      />

      <div className="site-container py-8 sm:py-10 max-w-2xl mx-auto space-y-6">
        {/* Step Progress Indicator */}
        <div className="space-y-2" aria-label="Progres formulir">
          <div className="grid grid-cols-4 gap-2 text-[11px] font-medium text-[var(--text-muted)]">
            {STEP_LABELS.map((label, idx) => {
              const stepNo = idx + 1;
              return (
                <span
                  key={label}
                  className={
                    stepNo === draft.step
                      ? 'font-semibold text-[var(--brand-ink)]'
                      : stepNo < draft.step
                      ? 'text-[var(--text-primary)]'
                      : ''
                  }
                >
                  {stepNo}. {label}
                </span>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((num) => (
              <div
                key={num}
                className={`h-2 rounded-full transition-colors ${
                  num <= draft.step ? 'bg-[var(--brand-primary)]' : 'bg-[var(--border-subtle)]'
                }`}
              />
            ))}
          </div>
        </div>

        {errorMsg && <ErrorNotice message={errorMsg} />}

        <form onSubmit={handleSubmit} className="maung-card p-5 sm:p-8 space-y-6">
        <div key={draft.step} className="maung-step-slide space-y-6">
        {/* STEP 1 */}
        {draft.step === 1 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                1. Jenis masalah apa yang ingin kamu laporkan?
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Pilih kategori yang paling mendekati situasi yang terjadi.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                {CATEGORIES.map((cat) => {
                  const selected = draft.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, category: cat }))}
                      className={`min-h-[48px] px-4 py-3 rounded-[14px] border text-left text-sm font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--text-primary)] font-semibold'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
              <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                Apakah kamu atau orang lain sedang dalam bahaya sekarang?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, isEmergency: false }))}
                  className={`min-h-[48px] px-4 py-3 rounded-2xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                    !draft.isEmergency
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  Tidak, situasi aman saat ini
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, isEmergency: true }))}
                  className={`min-h-[48px] px-4 py-3 rounded-2xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                    draft.isEmergency
                      ? 'border-red-500 bg-[var(--danger-soft)] text-[var(--danger-text)] font-semibold'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  Ya, ada bahaya mendesak sekarang
                </button>
              </div>

              {draft.isEmergency && (
                <div className="rounded-2xl border border-red-300 dark:border-red-800 bg-[var(--danger-soft)] p-4 space-y-2 text-sm text-[var(--danger-text)]">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Prioritas Darurat Aktif</span>
                  </div>
                  <p>
                    Laporanmu akan ditandai <strong>Darurat</strong> agar muncul paling atas di
                    layar Operator & Guru BK. Jika kamu berada dalam ancaman fisik segera, hubungi
                    orang dewasa terpercaya di dekatmu atau nomor darurat berikut:
                  </p>
                  <ul className="space-y-1 text-xs font-mono-tabular">
                    {(schoolInfo?.emergencyContacts || []).map((c) => (
                      <li key={c.label}>
                        • {c.label}: {c.number}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {draft.step === 2 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                2. Siapa pihak yang dilaporkan?
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Kami tidak meminta identitasmu. Agar BK bisa menelusuri, isi minimal nama{' '}
                <strong>atau</strong> ciri-ciri pihak yang dilaporkan.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="reportedName" className="block text-sm font-medium text-[var(--text-primary)]">
                Nama terlapor (jika tahu)
              </label>
              <input
                id="reportedName"
                type="text"
                value={draft.reportedName}
                onChange={(e) => setDraft((p) => ({ ...p, reportedName: e.target.value }))}
                placeholder="Contoh: Nama atau panggilan siswa"
                className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm focus:outline-2 focus:outline-[var(--brand-primary)]"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="reportedTraits" className="block text-sm font-medium text-[var(--text-primary)]">
                Ciri-ciri atau akun media sosial (wajib jika nama tidak diketahui)
              </label>
              <textarea
                id="reportedTraits"
                rows={3}
                value={draft.reportedTraits}
                onChange={(e) => setDraft((p) => ({ ...p, reportedTraits: e.target.value }))}
                placeholder="Contoh: Memakai jaket hitam, sering berkumpul di dekat kantin, atau username akun"
                className="w-full p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm focus:outline-2 focus:outline-[var(--brand-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="reportedClass" className="block text-sm font-medium text-[var(--text-primary)]">
                  Kelas terlapor (jika tahu)
                </label>
                <input
                  id="reportedClass"
                  type="text"
                  value={draft.reportedClass}
                  onChange={(e) => setDraft((p) => ({ ...p, reportedClass: e.target.value }))}
                  placeholder="Contoh: XI-F4"
                  className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="involvedCount" className="block text-sm font-medium text-[var(--text-primary)]">
                  Perkiraan jumlah orang terlibat
                </label>
                <input
                  id="involvedCount"
                  type="number"
                  min={1}
                  max={50}
                  value={draft.involvedCount}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      involvedCount: Math.max(1, Number.parseInt(e.target.value || '1', 10) || 1),
                    }))
                  }
                  className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm tabular-nums focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {draft.step === 3 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                3. Kapan, di mana, dan bagaimana kejadiannya?
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Isi ceritamu bisa memberi petunjuk tentang siapa kamu, jadi tulis seperlunya.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="incidentDate" className="block text-sm font-medium text-[var(--text-primary)]">
                  Tanggal atau perkiraan waktu
                </label>
                <input
                  id="incidentDate"
                  type="date"
                  value={draft.incidentDate}
                  onChange={(e) => setDraft((p) => ({ ...p, incidentDate: e.target.value }))}
                  className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="locationType" className="block text-sm font-medium text-[var(--text-primary)]">
                  Area kejadian
                </label>
                <select
                  id="locationType"
                  value={draft.locationType}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      locationType: e.target.value as DraftState['locationType'],
                    }))
                  }
                  className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm focus:outline-2 focus:outline-[var(--brand-primary)]"
                >
                  <option value="dalam_sekolah">Dalam lingkungan sekolah</option>
                  <option value="luar_sekolah">Luar sekolah</option>
                  <option value="online">Online / Media sosial / Chat</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="locationDetail" className="block text-sm font-medium text-[var(--text-primary)]">
                Sebutkan tempat atau platform spesifiknya
              </label>
              <input
                id="locationDetail"
                type="text"
                value={draft.locationDetail}
                onChange={(e) => setDraft((p) => ({ ...p, locationDetail: e.target.value }))}
                placeholder="Contoh: Koridor lantai 2, area parkir, atau grup WhatsApp kelas"
                className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm focus:outline-2 focus:outline-[var(--brand-primary)]"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Apakah kejadian masih berlangsung hingga sekarang?
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, isOngoing: true }))}
                  className={`min-h-[44px] px-3 rounded-xl border text-sm font-medium cursor-pointer ${
                    draft.isOngoing
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  Ya, masih berlangsung
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, isOngoing: false }))}
                  className={`min-h-[44px] px-3 rounded-xl border text-sm font-medium cursor-pointer ${
                    !draft.isOngoing
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  Sudah berhenti / sekali
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="chronology" className="block text-sm font-medium text-[var(--text-primary)]">
                Kronologi kejadian
              </label>
              <textarea
                id="chronology"
                rows={5}
                value={draft.chronology}
                onChange={(e) => setDraft((p) => ({ ...p, chronology: e.target.value }))}
                placeholder="Ceritakan urutan kejadian secara singkat dan jelas..."
                className="w-full p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm leading-relaxed focus:outline-2 focus:outline-[var(--brand-primary)]"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <label className="block text-sm font-medium text-[var(--text-primary)]">
                Bukti pendukung opsional (maks. 3 gambar JPG/PNG/WebP atau PDF, maks. 5 MB/file)
              </label>
              <p className="text-xs text-[var(--text-muted)]">
                Metadata EXIF/lokasi GPS dari foto dihapus otomatis oleh server sebelum disimpan.
              </p>
              <label className="min-h-[52px] px-4 py-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-muted)] flex items-center justify-center gap-2 text-sm font-medium text-[var(--brand-primary)] cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>Pilih Berkas Bukti ({files.length}/3)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {files.length > 0 && (
                <ul className="space-y-2 pt-1">
                  {files.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[var(--bg-muted)] text-xs text-[var(--text-primary)]"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 shrink-0 text-[var(--brand-primary)]" />
                        <span className="truncate">{f.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[var(--danger-text)] cursor-pointer"
                        aria-label={`Hapus ${f.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {draft.step === 4 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                4. Saksi & PIN Pengaman Laporan
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Cantumkan minimal satu saksi yang melihat kejadian, atau pilih opsi di bawah jika
                belum memiliki saksi.
              </p>

              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] cursor-pointer min-h-[48px]">
                <input
                  type="checkbox"
                  checked={draft.noWitnessYet}
                  onChange={(e) => setDraft((p) => ({ ...p, noWitnessYet: e.target.checked }))}
                  className="w-5 h-5 accent-[var(--brand-primary)]"
                />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Aku belum punya saksi (laporan tetap diterima dengan catatan butuh penelusuran tambahan)
                </span>
              </label>

              {!draft.noWitnessYet && (
                <div className="space-y-3 pt-2">
                  {draft.witnesses.map((w, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-muted)]">
                          Saksi #{idx + 1}
                        </span>
                        {draft.witnesses.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({
                                ...p,
                                witnesses: p.witnesses.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-xs text-[var(--danger-text)] min-h-[36px] px-2 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={w.name}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              witnesses: p.witnesses.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              ),
                            }))
                          }
                          placeholder="Nama saksi"
                          className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm"
                        />
                        <input
                          type="text"
                          value={w.className}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              witnesses: p.witnesses.map((item, i) =>
                                i === idx ? { ...item, className: e.target.value } : item
                              ),
                            }))
                          }
                          placeholder="Kelas saksi (contoh: X-E2)"
                          className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm"
                        />
                      </div>
                      <input
                        type="text"
                        value={w.contact || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            witnesses: p.witnesses.map((item, i) =>
                              i === idx ? { ...item, contact: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder="Kontak saksi jika ada (opsional)"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm"
                      />
                    </div>
                  ))}
                  {draft.witnesses.length < 5 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          witnesses: [...p.witnesses, { name: '', className: '', contact: '' }],
                        }))
                      }
                      className="min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] text-sm font-medium text-[var(--brand-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-muted)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Saksi Lain</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Summary */}
            <div className="p-4 rounded-2xl bg-[var(--bg-muted)] space-y-2 text-sm">
              <h3 className="font-display font-semibold text-[var(--text-primary)]">
                Ringkasan Laporan
              </h3>
              <p className="text-[var(--text-secondary)]">
                <strong>Kategori:</strong> {draft.category}
                {draft.isEmergency ? ' (Darurat)' : ''}
              </p>
              <p className="text-[var(--text-secondary)]">
                <strong>Terlapor:</strong> {draft.reportedName || draft.reportedTraits}{' '}
                {draft.reportedClass ? `(${draft.reportedClass})` : ''} · {draft.involvedCount} orang
              </p>
              <p className="text-[var(--text-secondary)]">
                <strong>Kejadian:</strong> {draft.incidentDate} · {draft.locationDetail}
              </p>
              <p className="text-[var(--text-secondary)] line-clamp-3">
                <strong>Kronologi:</strong> {draft.chronology}
              </p>
            </div>

            {/* PIN 6 digits */}
            <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--brand-primary)]" />
                <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Buat PIN 6 Angka untuk Membuka Tiketmu Nanti
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="PIN 6 angka"
                  className="min-h-[48px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-tabular text-base tracking-widest"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Ulangi PIN 6 angka"
                  className="min-h-[48px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-tabular text-base tracking-widest"
                />
              </div>
            </div>

            {/* Honesty pledge & anti-spam */}
            <div className="space-y-3">
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={honestyAccepted}
                  onChange={(e) => setHonestyAccepted(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-[var(--brand-primary)]"
                />
                <span className="text-sm text-[var(--text-primary)] leading-relaxed">
                  Laporan ini kubuat dengan jujur. Aku paham laporan palsu bisa merugikan orang lain.
                </span>
              </label>

              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] cursor-pointer min-h-[48px]">
                <input
                  type="checkbox"
                  checked={humanVerified}
                  onChange={(e) => setHumanVerified(e.target.checked)}
                  className="w-5 h-5 accent-[var(--brand-primary)]"
                />
                <span className="text-sm text-[var(--text-secondary)]">
                  Verifikasi keamanan ramah privasi (bukan pengiriman otomatis)
                </span>
              </label>
            </div>
          </div>
        )}

        </div>

        {/* Navigation Buttons */}
        <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          {draft.step > 1 ? (
            <button
              type="button"
              onClick={() => goStep(draft.step - 1)}
              className="min-h-[48px] px-5 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="min-h-[48px] px-4 rounded-[14px] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Batal
            </button>
          )}

          {draft.step < 4 ? (
            <button
              type="button"
              onClick={() => goStep(draft.step + 1)}
              className="min-h-[48px] px-6 rounded-[14px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] px-6 rounded-[14px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60 text-[var(--brand-on-primary)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <MaungEyesLoader label="Mengirim Laporan..." className="text-[var(--brand-on-primary)]" />
              ) : (
                <span>Kirim Laporan Anonim</span>
              )}
            </button>
          )}
        </div>
      </form>
      </div>
    </div>
  );
};
