import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  FileText,
  Lock,
  MessageCircleHeart,
  Paperclip,
  Send,
  Star,
} from 'lucide-react';
import type { AppRoute, AuthUser, CounselingSlot, CurhatRequest } from '../types.ts';
import { CURHAT_STATUS_LABELS, formatSlotRange, formatWibDateTime } from '../utils/format.ts';
import {
  EmptyState,
  ErrorNotice,
  PageHeader,
  SkeletonCard,
  StatusBadge,
  useToast,
} from './UiPrimitives.tsx';

interface CurhatPortalPageProps {
  token: string | null;
  user: AuthUser | null;
  onNavigate: (route: AppRoute) => void;
}

const TOPICS = [
  'Akademik',
  'Motivasi belajar',
  'Emosi / kesehatan mental',
  'Pertemanan',
  'Keluarga',
  'Karier dan kuliah',
  'Lainnya',
];

export const CurhatPortalPage: React.FC<CurhatPortalPageProps> = ({
  token,
  user,
  onNavigate,
}) => {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<CurhatRequest[]>([]);
  const [slots, setSlots] = useState<CounselingSlot[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // New Curhat Form
  const [showForm, setShowForm] = useState(true);
  const [topic, setTopic] = useState(TOPICS[0]);
  const [story, setStory] = useState('');
  const [urgency, setUrgency] = useState<'biasa' | 'segera' | 'mendesak'>('biasa');
  const [preference, setPreference] = useState<'chat_daring' | 'tatap_muka'>('chat_daring');
  const [chosenSlotId, setChosenSlotId] = useState('');
  const [formMsg, setFormMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Chat & Attachment
  const [chatBody, setChatBody] = useState('');
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Reschedule & Rating
  const [rescheduleSlotId, setRescheduleSlotId] = useState('');
  const [ratingVal, setRatingVal] = useState(5);
  const [ratingReview, setRatingReview] = useState('');

  const loadData = useCallback(async () => {
    if (!token || user?.role !== 'student') return;
    setLoading(true);
    try {
      const [reqRes, slotRes] = await Promise.all([
        fetch('/api/curhat/requests', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/curhat/slots', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const reqData = await reqRes.json();
      const slotData = await slotRes.json();
      if (reqRes.ok) {
        const list = reqData.requests || [];
        setRequests(list);
        if (list.length > 0 && !selectedId) {
          setSelectedId(list[0].id);
          setShowForm(false);
        }
      }
      if (slotRes.ok) setSlots(slotData.slots || []);
    } finally {
      setLoading(false);
    }
  }, [token, user?.role, selectedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // If not logged in as student, show clear honest intro & login CTA
  if (!token || !user || user.role !== 'student') {
    return (
      <div className="pb-20 md:pb-14">
        <PageHeader
          eyebrow="Jalur B · Internal & Beridentitas"
          title="Curhat ke BK"
          description="Layanan konsultasi pribadi bagi siswa SMA Negeri 1 Tasikmalaya yang terverifikasi untuk bercerita dengan tenang bersama Guru BK."
          breadcrumbs={[{ label: 'Curhat ke BK' }]}
          onNavigate={onNavigate}
        />

        <div className="site-container py-10 max-w-3xl mx-auto maung-fade-up">
          <div className="maung-card p-6 sm:p-10 space-y-6">
            <div className="flex items-center gap-3 text-[var(--brand-ink)]">
              <MessageCircleHeart className="w-6 h-6 shrink-0 text-[var(--brand-primary)]" strokeWidth={1.6} />
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
                Masuk dengan akun siswa untuk memulai
              </h2>
            </div>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Untuk masalah pribadi—seperti motivasi belajar turun, stres, cemas, masalah
              pertemanan atau keluarga, dan bingung memilih jurusan/kuliah—kamu perlu masuk dengan
              akun siswa terverifikasi agar Guru BK dapat mengenal dan mendampingimu secara langsung.
            </p>

            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <Lock className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>Pernyataan Kerahasiaan yang Jujur</span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                BK menjaga kerahasiaan cerita siswa, kecuali ada risiko membahayakan diri sendiri
                atau orang lain; dalam kondisi itu BK akan melibatkan pihak yang diperlukan dan akan
                memberi tahu siswa dulu bila memungkinkan.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[48px] px-6 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer transition-colors"
              >
                Masuk atau Daftar Akun Siswa
              </button>
              <button
                type="button"
                onClick={() => onNavigate('lapor')}
                className="min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer transition-colors"
              >
                Ingin Lapor Tanpa Nama? Pilih Jalur A
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeRequest = requests.find((r) => r.id === selectedId) || null;

  const handleSubmitCurhat = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/curhat/requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          topic,
          story,
          urgency,
          preference,
          slotId: chosenSlotId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormMsg(data.error || 'Gagal mengirim curhat.');
        return;
      }
      setStory('');
      setChosenSlotId('');
      setShowForm(false);
      setSelectedId(data.request.id);
      showToast('Curhatmu berhasil dikirim ke Guru BK.');
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookOrReschedule = async (reqId: string) => {
    if (!rescheduleSlotId) return;
    const res = await fetch(`/api/curhat/requests/${reqId}/book`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ slotId: rescheduleSlotId }),
    });
    if (res.ok) {
      setRescheduleSlotId('');
      showToast('Jadwal konseling terkonfirmasi.');
      await loadData();
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest || (!chatBody.trim() && !chatFile)) return;
    setSendingMsg(true);
    try {
      const fd = new FormData();
      fd.append('body', chatBody);
      if (chatFile) fd.append('attachment', chatFile);

      const res = await fetch(`/api/curhat/requests/${activeRequest.id}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.request) {
        setRequests((prev) => prev.map((r) => (r.id === data.request.id ? data.request : r)));
        setChatBody('');
        setChatFile(null);
      }
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;
    const res = await fetch(`/api/curhat/requests/${activeRequest.id}/rate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ rating: ratingVal, review: ratingReview }),
    });
    const data = await res.json();
    if (res.ok && data.request) {
      setRequests((prev) => prev.map((r) => (r.id === data.request.id ? data.request : r)));
      showToast('Terima kasih atas penilaian layanan konselingmu.');
    }
  };

  return (
    <div className="pb-20 md:pb-14">
      <PageHeader
        eyebrow={`Jalur B · ${user.fullName} (${user.className || 'Siswa'})`}
        title="Curhat & Konseling BK"
        description="Ceritakan persoalan pribadimu atau pilih slot jadwal tatap muka dan chat daring bersama Guru BK."
        breadcrumbs={[{ label: 'Curhat ke BK' }]}
        onNavigate={onNavigate}
        rightSlot={
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer transition-colors"
          >
            {showForm ? 'Lihat Riwayat Curhat' : '+ Ajukan Curhat Baru'}
          </button>
        }
      />

      <div className="site-container py-8 sm:py-10 space-y-6 maung-fade-up">

      {/* Appointment Reminder Banner */}
      {requests.some((r) => r.appointment) && (
        <div className="maung-card bg-[var(--brand-soft)]/70 p-4 flex items-start gap-3 text-sm">
          <Bell className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-[var(--text-primary)]">Pengingat Jadwal Konseling Aktif</p>
            {requests
              .filter((r) => r.appointment)
              .map((r) => (
                <p key={r.id} className="text-xs text-[var(--text-secondary)]">
                  • <strong>{r.topic}</strong> bersama {r.appointment!.bkName} —{' '}
                  {formatSlotRange(r.appointment!.slotStart, r.appointment!.slotEnd)} (
                  {r.appointment!.mode === 'tatap_muka' ? 'Tatap Muka di Ruang BK' : 'Chat Daring'})
                </p>
              ))}
          </div>
        </div>
      )}

      {showForm ? (
        <form
          onSubmit={handleSubmitCurhat}
          className="max-w-2xl maung-card p-6 sm:p-8 space-y-5"
        >
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Formulir Curhat ke Guru BK
          </h2>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <strong>Kerahasiaan Jujur:</strong> BK menjaga kerahasiaan cerita siswa, kecuali ada
            risiko membahayakan diri sendiri atau orang lain; dalam kondisi itu BK akan melibatkan
            pihak yang diperlukan dan akan memberi tahu siswa dulu bila memungkinkan.
          </div>

          {formMsg && <ErrorNotice message={formMsg} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="curTopic" className="text-sm font-medium text-[var(--text-primary)]">
                Topik
              </label>
              <select
                id="curTopic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="curUrg" className="text-sm font-medium text-[var(--text-primary)]">
                Tingkat Urgensi
              </label>
              <select
                id="curUrg"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as typeof urgency)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              >
                <option value="biasa">Biasa</option>
                <option value="segera">Perlu segera</option>
                <option value="mendesak">Mendesak</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-[var(--text-primary)] block">
              Preferensi Pendampingan
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPreference('chat_daring')}
                className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                  preference === 'chat_daring'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-ink)] font-semibold'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                Chat Daring
              </button>
              <button
                type="button"
                onClick={() => setPreference('tatap_muka')}
                className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                  preference === 'tatap_muka'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-ink)] font-semibold'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                Tatap Muka di Ruang BK
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="curStory" className="text-sm font-medium text-[var(--text-primary)]">
              Ceritakan yang sedang kamu rasakan
            </label>
            <textarea
              id="curStory"
              rows={5}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              placeholder="Tulis ceritamu dengan nyaman..."
              className="w-full p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="curSlot" className="text-sm font-medium text-[var(--text-primary)]">
              Booking Slot Jadwal Guru BK (opsional)
            </label>
            <select
              id="curSlot"
              value={chosenSlotId}
              onChange={(e) => setChosenSlotId(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
            >
              <option value="">Belum pilih slot (kirim cerita dulu)</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.bkName} — {formatSlotRange(s.slotStart, s.slotEnd)} (
                  {s.mode === 'tatap_muka' ? 'Tatap Muka' : 'Chat Daring'})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-semibold text-sm cursor-pointer disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Mengirim...' : 'Kirim Curhat ke Guru BK'}
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Request List */}
          <div className="lg:col-span-4 space-y-3">
            {loading ? (
              <div className="space-y-3">
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
              </div>
            ) : requests.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat curhat"
                message="Kamu belum pernah mengirim curhat pribadi. Mulai bercerita kapan pun kamu siap."
                actionLabel="Ajukan Curhat Baru"
                onAction={() => setShowForm(true)}
              />
            ) : (
              requests.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full text-left p-4 rounded-[20px] border space-y-2 cursor-pointer transition-colors ${
                    selectedId === r.id
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]/70 shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <StatusBadge
                      label={CURHAT_STATUS_LABELS[r.status] || r.status}
                      tone={r.status === 'selesai' ? 'sage' : 'amber'}
                    />
                    <span className="font-mono-tabular">{formatWibDateTime(r.createdAt)}</span>
                  </div>
                  <h3 className="font-display font-semibold text-base text-[var(--text-primary)]">
                    {r.topic}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{r.story}</p>
                </button>
              ))
            )}
          </div>

          {/* Detail & Chat */}
          <div className="lg:col-span-8">
            {activeRequest ? (
              <div className="maung-card p-6 space-y-6">
                <div className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{CURHAT_STATUS_LABELS[activeRequest.status] || activeRequest.status}</span>
                    <span>·</span>
                    <span>Urgensi: {activeRequest.urgency}</span>
                    <span>·</span>
                    <span>
                      {activeRequest.preference === 'tatap_muka' ? 'Tatap Muka' : 'Chat Daring'}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    {activeRequest.topic}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] pt-1 whitespace-pre-wrap">
                    {activeRequest.story}
                  </p>
                </div>

                {/* Booking / Reschedule Slot */}
                <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Calendar className="w-4 h-4 text-[var(--brand-primary)]" />
                    <span>Jadwal Konseling</span>
                  </div>
                  {activeRequest.appointment ? (
                    <p className="text-xs sm:text-sm text-[var(--text-primary)]">
                      Terkonfirmasi bersama <strong>{activeRequest.appointment.bkName}</strong> pada{' '}
                      {formatSlotRange(
                        activeRequest.appointment.slotStart,
                        activeRequest.appointment.slotEnd
                      )}
                    </p>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      Belum ada slot terjadwal. Pilih slot waktu Guru BK di bawah ini.
                    </p>
                  )}

                  {activeRequest.status !== 'selesai' && slots.length > 0 && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={rescheduleSlotId}
                        onChange={(e) => setRescheduleSlotId(e.target.value)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                      >
                        <option value="">
                          {activeRequest.appointment ? 'Pilih slot untuk jadwal ulang...' : 'Pilih slot tersedia...'}
                        </option>
                        {slots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.bkName} — {formatSlotRange(s.slotStart, s.slotEnd)} (
                            {s.mode === 'tatap_muka' ? 'Tatap Muka' : 'Chat Daring'})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleBookOrReschedule(activeRequest.id)}
                        disabled={!rescheduleSlotId}
                        className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        {activeRequest.appointment ? 'Jadwalkan Ulang' : 'Konfirmasi Jadwal'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Chat with Guru BK + Optional Attachment */}
                <div className="space-y-3">
                  <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Ruang Percakapan dengan Guru BK
                  </h3>
                  <div className="max-h-72 overflow-y-auto space-y-2.5 p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                    {activeRequest.messages.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] text-center py-4">
                        Belum ada pesan. Kamu dapat mengirim pesan atau lampiran ke Guru BK.
                      </p>
                    ) : (
                      activeRequest.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex flex-col ${
                            m.senderRole === 'student' ? 'items-end' : 'items-start'
                          }`}
                        >
                          <span className="text-[11px] text-[var(--text-muted)] mb-1">
                            {m.senderName} · {formatWibDateTime(m.createdAt)}
                          </span>
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm space-y-1.5 ${
                              m.senderRole === 'student'
                                ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                                : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                            }`}
                          >
                            <p>{m.body}</p>
                            {m.attachmentUrl && (
                              <a
                                href={m.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs underline"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>{m.attachmentName || 'Lihat lampiran'}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={chatBody}
                        onChange={(e) => setChatBody(e.target.value)}
                        placeholder="Tulis pesan untuk Guru BK..."
                        className="flex-1 min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                      />
                      <label className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] flex items-center justify-center cursor-pointer hover:bg-[var(--bg-muted)]">
                        <Paperclip className="w-4 h-4 text-[var(--text-secondary)]" />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={(e) => setChatFile(e.target.files?.[0] || null)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={sendingMsg}
                        className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Send className="w-4 h-4" />
                        <span>Kirim</span>
                      </button>
                    </div>
                    {chatFile && (
                      <p className="text-xs text-[var(--text-muted)]">
                        Lampiran dipilih: {chatFile.name}{' '}
                        <button
                          type="button"
                          onClick={() => setChatFile(null)}
                          className="text-[var(--danger-text)] underline ml-1"
                        >
                          Batal
                        </button>
                      </p>
                    )}
                  </form>
                </div>

                {/* Service Rating after session completed */}
                {activeRequest.status === 'selesai' && (
                  <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                    <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Penilaian Layanan Konseling
                    </h3>
                    {activeRequest.serviceRating ? (
                      <div className="p-4 rounded-2xl bg-[var(--sage-soft)] text-sm text-[var(--sage-text)] flex items-center gap-2 font-medium">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Terima kasih! Kamu memberi penilaian {activeRequest.serviceRating}/5 bintang.
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitRating} className="space-y-3">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setRatingVal(s)}
                              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-muted)] cursor-pointer"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  s <= ratingVal
                                    ? 'fill-[var(--accent-warm)] text-[var(--accent-warm)]'
                                    : 'text-[var(--border-strong)]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={ratingReview}
                          onChange={(e) => setRatingReview(e.target.value)}
                          placeholder="Kesan atau masukan singkat setelah konseling (opsional)..."
                          className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                        />
                        <button
                          type="submit"
                          className="min-h-[44px] px-5 rounded-xl bg-[var(--accent-warm)] hover:bg-[var(--accent-warm-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Kirim Penilaian Layanan
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="maung-card p-8 text-sm text-[var(--text-muted)]">
                Pilih salah satu riwayat curhat di sebelah kiri.
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
