import React, { useState } from 'react';
import {
  Clock,
  FileText,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type { AppRoute, ReporterCaseView } from '../types.ts';
import { formatWibDateTime, LOCATION_LABELS, STATUS_LABELS } from '../utils/format.ts';
import { MaungEyesLoader } from './MaungMotifs.tsx';
import {
  EmptyState,
  ErrorNotice,
  getReportStatusTone,
  PageHeader,
  StatusBadge,
  useToast,
} from './UiPrimitives.tsx';

interface TrackReportPageProps {
  initialTicketCode?: string;
  onNavigate?: (route: AppRoute) => void;
}

export const TrackReportPage: React.FC<TrackReportPageProps> = ({
  initialTicketCode = '',
  onNavigate = () => {},
}) => {
  const { showToast } = useToast();
  const [ticketCode, setTicketCode] = useState(initialTicketCode);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Kept strictly in React memory — never in localStorage
  const [reporterToken, setReporterToken] = useState<string | null>(null);
  const [report, setReport] = useState<ReporterCaseView | null>(null);

  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const [contactInput, setContactInput] = useState('');
  const [discloseIdentity, setDiscloseIdentity] = useState(false);
  const [identityInput, setIdentityInput] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [contactNotice, setContactNotice] = useState('');

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/anon/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketCode, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Tidak dapat membuka laporan.');
        return;
      }
      setReporterToken(data.token);
      setReport(data.report);
      setPin('');
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const refreshReport = async () => {
    if (!reporterToken) return;
    try {
      const res = await fetch('/api/anon/report', {
        headers: { Authorization: `Bearer ${reporterToken}` },
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setReport(data.report);
      }
    } catch {
      // ignore transient error
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reporterToken || !chatText.trim()) return;
    setSendingChat(true);
    try {
      const res = await fetch('/api/anon/report/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reporterToken}`,
        },
        body: JSON.stringify({ body: chatText }),
      });
      const data = await res.json();
      if (res.ok && data.message && report) {
        setReport({ ...report, messages: [...report.messages, data.message] });
        setChatText('');
      }
    } finally {
      setSendingChat(false);
    }
  };

  const submitVoluntaryContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reporterToken) return;
    setContactNotice('');
    setSavingContact(true);
    try {
      const res = await fetch('/api/anon/report/voluntary-contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reporterToken}`,
        },
        body: JSON.stringify({
          contact: contactInput,
          discloseIdentity,
          identityInfo: identityInput,
          consentConfirmed: consentChecked,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactNotice(data.error || 'Gagal menyimpan informasi sukarela.');
        return;
      }
      setReport(data.report);
      setContactInput('');
      setIdentityInput('');
      setConsentChecked(false);
      setContactNotice('Tersimpan terenkripsi. Hanya Guru BK yang menangani yang bisa melihatnya.');
      showToast('Informasi sukarela tersimpan terenkripsi.');
    } finally {
      setSavingContact(false);
    }
  };

  if (!report) {
    return (
      <div className="pb-20 md:pb-14">
        <PageHeader
          eyebrow="Jalur A · Pelapor Anonim"
          title="Cek Status & Chat Laporan"
          description="Masukkan Kode Tiket dan PIN 6 angka yang kamu buat saat mengirim laporan anonim."
          breadcrumbs={[{ label: 'Cek Laporan' }]}
          onNavigate={onNavigate}
        />

        <div className="site-container py-10 max-w-lg mx-auto space-y-6">
          {errorMsg && <ErrorNotice message={errorMsg} />}

          <form onSubmit={handleLookup} className="maung-card p-6 sm:p-8 space-y-5 maung-fade-up">
          <div className="space-y-2">
            <label htmlFor="ticketCodeInput" className="block text-sm font-medium text-[var(--text-primary)]">
              Kode Tiket
            </label>
            <input
              id="ticketCodeInput"
              type="text"
              value={ticketCode}
              onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
              placeholder="Contoh: UNS-7K3M-9QX2"
              className="w-full min-h-[48px] px-4 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono-tabular text-base tracking-wider uppercase"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="pinInput" className="block text-sm font-medium text-[var(--text-primary)]">
              PIN 6 Angka
            </label>
            <input
              id="pinInput"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="w-full min-h-[48px] px-4 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono-tabular text-base tracking-widest"
            />
          </div>

          {loading ? (
            <div className="min-h-[48px] flex items-center justify-center rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              <MaungEyesLoader label="Membuka laporan dengan aman..." />
            </div>
          ) : (
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-[14px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-semibold text-sm transition-colors cursor-pointer"
            >
              Buka Laporan Saya
            </button>
          )}
        </form>

        <div className="maung-card p-4 text-xs text-[var(--text-secondary)] space-y-1.5">
          <p className="font-semibold text-[var(--text-primary)]">
            Tiket Demo Pengujian (Data Fiktif)
          </p>
          <p>
            Kode Tiket: <code className="font-mono-tabular font-semibold">UNS-DEMO-1001</code> · PIN:{' '}
            <code className="font-mono-tabular font-semibold">123456</code>
          </p>
          <button
            type="button"
            onClick={() => {
              setTicketCode('UNS-DEMO-1001');
              setPin('123456');
            }}
            className="text-[var(--brand-ink)] font-semibold hover:underline cursor-pointer min-h-[36px]"
          >
            Isi otomatis tiket demo
          </button>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-20 md:pb-14">
      <PageHeader
        eyebrow={`Jalur A · ${report.category}`}
        title="Pemantauan Laporan Anonim"
        description={`Laporan dibuat pada ${formatWibDateTime(report.createdAt)}. Gunakan ruang chat untuk berkomunikasi aman dengan Operator dan Guru BK.`}
        breadcrumbs={[
          { label: 'Cek Laporan', route: 'cek-laporan' },
          { label: 'Detail Kasus' },
        ]}
        onNavigate={onNavigate}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={STATUS_LABELS[report.status]}
              tone={getReportStatusTone(report.status, report.isEmergency)}
            />
            {report.isEmergency && <StatusBadge label="Darurat" tone="danger" />}
            {report.needsMoreInvestigation && (
              <StatusBadge label="Butuh penelusuran tambahan" tone="neutral" />
            )}
          </div>
        }
      />

      <div className="site-container py-8 sm:py-10 max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              refreshReport();
              showToast('Status laporan disegarkan.', 'info');
            }}
            className="min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setReporterToken(null);
              setReport(null);
            }}
            className="min-h-[44px] px-4 rounded-[12px] border border-[var(--border-subtle)] hover:bg-[var(--bg-muted)] text-sm font-medium text-[var(--text-secondary)] cursor-pointer"
          >
            Tutup Sesi
          </button>
        </div>

      {report.closeReason && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4 text-sm text-[var(--text-primary)]">
          <strong>Catatan Penutupan / Hasil Akhir:</strong> {report.closeReason}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Chat Dua Arah Anonim */}
        <section className="lg:col-span-3 maung-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[var(--brand-primary)]" strokeWidth={1.75} />
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Chat Dua Arah dengan Operator / BK
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Operator dan Guru BK dapat menanyakan detail lanjutan di sini tanpa mengetahui siapa
            kamu.
          </p>

          <div className="flex-1 min-h-[240px] max-h-[420px] overflow-y-auto space-y-3 p-3 rounded-[16px] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {report.messages.length === 0 ? (
              <EmptyState
                title="Belum ada pesan"
                message="Kamu bisa menulis pesan atau menunggu tanggapan Operator dan Guru BK."
              />
            ) : (
              report.messages.map((m) => {
                const isReporter = m.senderRole === 'reporter';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isReporter ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[11px] text-[var(--text-muted)] mb-1">
                      {m.senderLabel} · {formatWibDateTime(m.createdAt)}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-[16px] px-4 py-2.5 text-sm leading-relaxed ${
                        isReporter
                          ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] font-medium'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={sendMessage} className="flex gap-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Tulis balasan anonim..."
              className="flex-1 min-h-[46px] px-4 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-sm focus:outline-2 focus:outline-[var(--brand-primary)]"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatText.trim()}
              className="min-h-[46px] px-4 rounded-[14px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 text-[var(--brand-on-primary)] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Kirim</span>
            </button>
          </form>
        </section>

        {/* Linimasa & Ringkasan */}
        <aside className="lg:col-span-2 space-y-6">
          <div className="maung-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--brand-primary)]" />
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Linimasa Penanganan
              </h2>
            </div>
            <ol className="space-y-3 text-sm">
              {report.events.map((ev) => (
                <li
                  key={ev.id}
                  className="pb-3 border-b border-[var(--border-subtle)] last:border-b-0 last:pb-0 space-y-1"
                >
                  <p className="text-[var(--text-primary)] font-medium">{ev.description}</p>
                  <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
                    {ev.actorLabel} · {formatWibDateTime(ev.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div className="maung-card p-5 space-y-3 text-sm">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Ringkasan Laporanmu
            </h2>
            <p className="text-[var(--text-secondary)]">
              <strong>Terlapor:</strong> {report.reportedName || report.reportedTraits}{' '}
              {report.reportedClass ? `(${report.reportedClass})` : ''}
            </p>
            <p className="text-[var(--text-secondary)]">
              <strong>Lokasi:</strong> {LOCATION_LABELS[report.locationType]} —{' '}
              {report.locationDetail}
            </p>
            <p className="text-[var(--text-secondary)]">{report.chronology}</p>
            {report.attachments.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Lampiran Bukti</p>
                {report.attachments.map((att) => (
                  <a
                    key={att.id}
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-xs text-[var(--brand-ink)] hover:underline min-h-[36px]"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span className="truncate">{att.originalName}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Voluntary Contact / Identity Disclosure */}
      <section className="maung-card p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Lock className="w-5 h-5 text-[var(--accent-warm)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Opsional: Bagikan Kontak atau Identitas Secara Sukarela
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Kamu tetap boleh anonim sepenuhnya. Namun jika suatu saat kamu ingin dihubungi untuk
              tindak lanjut langsung, informasi di bawah dienkripsi dan{' '}
              <strong>hanya terlihat oleh Guru BK yang menangani</strong>.
            </p>
          </div>
        </div>

        {(report.hasVoluntaryContact || report.hasIdentityDisclosed) && (
          <p className="text-xs font-medium text-[var(--brand-primary)]">
            Kamu sudah mengirimkan kontak/identitas sukarela yang tersimpan terenkripsi.
          </p>
        )}

        {contactNotice && (
          <p className="text-xs font-medium text-[var(--brand-primary)]">{contactNotice}</p>
        )}

        <form onSubmit={submitVoluntaryContact} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={contactInput}
              onChange={(e) => setContactInput(e.target.value)}
              placeholder="Nomor WhatsApp / kontak tindak lanjut (opsional)"
              className="min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
            />
            <div className="flex items-center gap-2 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] min-h-[46px]">
              <input
                id="discloseIdCheck"
                type="checkbox"
                checked={discloseIdentity}
                onChange={(e) => setDiscloseIdentity(e.target.checked)}
                className="w-4 h-4 accent-[var(--brand-primary)]"
              />
              <label htmlFor="discloseIdCheck" className="text-xs text-[var(--text-secondary)] cursor-pointer">
                Saya juga bersedia membuka nama & kelas ke Guru BK
              </label>
            </div>
          </div>

          {discloseIdentity && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-[var(--accent-warm)] font-medium">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Peringatan: Setelah dikirim, Guru BK yang menangani dapat melihat nama/kelas ini.</span>
              </div>
              <input
                type="text"
                value={identityInput}
                onChange={(e) => setIdentityInput(e.target.value)}
                placeholder="Nama lengkap dan kelas (hanya terlihat oleh Guru BK)"
                className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer min-h-[36px]">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="w-4 h-4 accent-[var(--brand-primary)]"
            />
            <span>Saya memahami dan secara sadar menyetujui pembagian data terenkripsi ini hanya untuk Guru BK.</span>
          </label>

          <button
            type="submit"
            disabled={savingContact}
            className="min-h-[44px] px-5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] hover:bg-[var(--border-subtle)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            {savingContact ? 'Menyimpan...' : 'Kirim Kontak Sukarela Terenkripsi'}
          </button>
        </form>
      </section>
      </div>
    </div>
  );
};
