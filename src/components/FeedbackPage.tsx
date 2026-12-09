import React, { useEffect, useState } from 'react';
import { CheckCircle2, MessageSquarePlus, Rocket, Star, ThumbsUp } from 'lucide-react';
import type { AppRoute, FeedbackItem } from '../types.ts';
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_TYPE_LABELS,
  formatWibDateTime,
} from '../utils/format.ts';
import {
  EmptyState,
  ErrorNotice,
  PageHeader,
  SkeletonCard,
  StatusBadge,
  useToast,
} from './UiPrimitives.tsx';

const DEVICE_TOKEN_KEY = 'unsend_feedback_device_v1';
const VOTED_IDS_KEY = 'unsend_feedback_voted_v1';

function getOrCreateDeviceToken(): string {
  try {
    let tok = localStorage.getItem(DEVICE_TOKEN_KEY);
    if (!tok || tok.length < 12) {
      tok =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(DEVICE_TOKEN_KEY, tok);
    }
    return tok;
  } catch {
    return `mem-${Date.now()}-unsend`;
  }
}

interface FeedbackPageProps {
  onNavigate?: (route: AppRoute) => void;
}

export const FeedbackPage: React.FC<FeedbackPageProps> = ({ onNavigate = () => {} }) => {
  const { showToast } = useToast();
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [votedIds, setVotedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(VOTED_IDS_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [votingId, setVotingId] = useState<string | null>(null);

  const [type, setType] = useState<'kritik' | 'saran' | 'bug' | 'ide_fitur'>('saran');
  const [category, setCategory] = useState<'tampilan' | 'kemudahan' | 'keamanan' | 'fitur' | 'layanan_bk'>('fitur');
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState(5);
  const [authorName, setAuthorName] = useState('');
  const [authorContact, setAuthorContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadPublicFeedback = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/feedback/public');
      const data = await res.json();
      if (res.ok) {
        setItems(data.items || []);
      } else {
        setLoadError('Gagal memuat daftar kritik & saran.');
      }
    } catch {
      setLoadError('Koneksi bermasalah saat memuat roadmap sekolah.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPublicFeedback();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          category,
          message,
          rating,
          authorName: authorName.trim() || 'Anonim',
          authorContact: authorContact.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal mengirim masukan.');
        return;
      }
      setMessage('');
      setAuthorName('');
      setAuthorContact('');
      setRating(5);
      setSuccessMsg('Terima kasih! Masukanmu sudah diterima dan tercatat.');
      showToast('Masukan berhasil dikirim.');
      await loadPublicFeedback();
    } catch {
      setErrorMsg('Koneksi bermasalah. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (id: string) => {
    if (votedIds.includes(id)) return;
    setVotingId(id);
    try {
      const deviceToken = getOrCreateDeviceToken();
      const res = await fetch(`/api/feedback/${id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceToken }),
      });
      const data = await res.json();
      if (res.ok) {
        setItems((prev) =>
          prev.map((it) => (it.id === id ? { ...it, voteCount: data.voteCount } : it))
        );
        const nextVoted = Array.from(new Set([...votedIds, id]));
        setVotedIds(nextVoted);
        showToast('Dukunganmu tercatat.');
        try {
          localStorage.setItem(VOTED_IDS_KEY, JSON.stringify(nextVoted));
        } catch {
          // ignore storage errors
        }
      }
    } finally {
      setVotingId(null);
    }
  };

  const roadmapItems = items
    .filter((it) => ['direncanakan', 'dikerjakan', 'selesai'].includes(it.status))
    .sort((a, b) => (b.voteCount || 0) - (a.voteCount || 0));

  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="Terbuka Tanpa Login · Default Anonim"
        title="Kritik, Saran & Roadmap Layanan"
        description="Bantu kami menjadikan layanan Bimbingan Konseling SMA Negeri 1 Tasikmalaya semakin ramah, aman, dan nyaman digunakan."
        breadcrumbs={[{ label: 'Kritik & Saran' }]}
        onNavigate={onNavigate}
      />

      <div className="site-container py-10 sm:py-12 space-y-10">
        {loadError && <ErrorNotice message={loadError} onRetry={loadPublicFeedback} />}

        {/* Public Roadmap Section */}
        <section className="maung-card p-6 sm:p-8 space-y-5 maung-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Rocket className="w-5 h-5 text-[var(--brand-primary)]" strokeWidth={1.6} />
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                Roadmap Publik Sekolah
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              1 dukungan per perangkat (tanpa login & tanpa pelacakan)
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </div>
          ) : roadmapItems.length === 0 ? (
            <EmptyState
              title="Belum ada item di Roadmap Publik"
              message="Usulan yang disetujui Admin untuk direncanakan, dikerjakan, atau diselesaikan akan tampil di sini."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roadmapItems.map((item) => {
                const hasVoted = votedIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <StatusBadge
                          label={`${FEEDBACK_STATUS_LABELS[item.status]} · ${FEEDBACK_CATEGORY_LABELS[item.category]}`}
                          tone={item.status === 'selesai' ? 'sage' : 'amber'}
                        />
                        <span className="text-[var(--text-muted)] font-mono-tabular">
                          {FEEDBACK_TYPE_LABELS[item.type]}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                        {item.message}
                      </p>
                      {item.publicReply && (
                        <p className="text-xs text-[var(--text-secondary)] pt-1">
                          <strong className="text-[var(--text-primary)]">Tanggapan:</strong>{' '}
                          {item.publicReply}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                      <span className="text-xs text-[var(--text-muted)]">Oleh {item.authorName}</span>
                      <button
                        type="button"
                        disabled={hasVoted || votingId === item.id}
                        onClick={() => handleVote(item.id)}
                        className={`min-h-[40px] px-3.5 rounded-[10px] text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                          hasVoted
                            ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)] cursor-default'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--brand-primary)] text-[var(--text-primary)] cursor-pointer'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>
                          {hasVoted ? 'Didukung' : 'Dukung'} ({item.voteCount || 0})
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-5 maung-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2 font-display font-semibold text-base text-[var(--text-primary)]">
              <MessageSquarePlus className="w-5 h-5 text-[var(--brand-primary)]" strokeWidth={1.6} />
              <span>Kirim Masukan</span>
            </div>

            {errorMsg && <ErrorNotice message={errorMsg} />}

            {successMsg && (
              <div className="rounded-[12px] bg-[var(--sage-soft)] text-[var(--sage-text)] px-3.5 py-2.5 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="fbType" className="text-xs font-medium text-[var(--text-primary)]">
                  Jenis
                </label>
                <select
                  id="fbType"
                  value={type}
                  onChange={(e) => setType(e.target.value as typeof type)}
                  className="w-full min-h-[44px] px-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="kritik">Kritik</option>
                  <option value="saran">Saran</option>
                  <option value="bug">Laporan Bug</option>
                  <option value="ide_fitur">Ide Fitur</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="fbCat" className="text-xs font-medium text-[var(--text-primary)]">
                  Kategori
                </label>
                <select
                  id="fbCat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="w-full min-h-[44px] px-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="tampilan">Tampilan</option>
                  <option value="kemudahan">Kemudahan</option>
                  <option value="keamanan">Keamanan</option>
                  <option value="fitur">Fitur</option>
                  <option value="layanan_bk">Layanan BK</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-medium text-[var(--text-primary)] block">
                Penilaian Pengalaman ({rating}/5)
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Beri ${star} bintang`}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-muted)] cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating
                          ? 'fill-[var(--accent-warm)] text-[var(--accent-warm)]'
                          : 'text-[var(--border-strong)]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="fbMsg" className="text-xs font-medium text-[var(--text-primary)]">
                Pesan Masukan
              </label>
              <textarea
                id="fbMsg"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tulis kritik, saran, kendala teknis, atau ide fitur..."
                className="w-full p-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Nama (opsional, default Anonim)"
                aria-label="Nama pengirim (opsional)"
                className="min-h-[44px] px-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
              />
              <input
                type="text"
                value={authorContact}
                onChange={(e) => setAuthorContact(e.target.value)}
                placeholder="Kontak (opsional, privat Admin)"
                aria-label="Kontak pengirim (opsional)"
                className="min-h-[44px] px-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60 text-[var(--brand-on-primary)] font-semibold text-sm cursor-pointer transition-colors"
            >
              {submitting ? 'Mengirim...' : 'Kirim Kritik & Saran'}
            </button>
          </form>

          {/* Public Feed */}
          <section className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Semua Masukan & Tindak Lanjut Sekolah
            </h2>
            {loading ? (
              <div className="space-y-3">
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                title="Belum ada masukan"
                message="Kirim masukan pertamamu melalui formulir di samping untuk membantu peningkatan layanan."
              />
            ) : (
              <div className="space-y-3">
                {items.map((item) => {
                  const hasVoted = votedIds.includes(item.id);
                  return (
                    <article key={item.id} className="maung-card p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            label={FEEDBACK_STATUS_LABELS[item.status]}
                            tone={
                              item.status === 'selesai'
                                ? 'sage'
                                : item.status === 'ditolak'
                                ? 'danger'
                                : 'amber'
                            }
                          />
                          <span>
                            {FEEDBACK_TYPE_LABELS[item.type]} · {FEEDBACK_CATEGORY_LABELS[item.category]}
                          </span>
                        </div>
                        <span className="font-mono-tabular">
                          {item.rating}/5 · {formatWibDateTime(item.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm text-[var(--text-primary)] leading-relaxed">{item.message}</p>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <p className="text-xs text-[var(--text-muted)]">Oleh {item.authorName}</p>
                        <button
                          type="button"
                          disabled={hasVoted || votingId === item.id}
                          onClick={() => handleVote(item.id)}
                          className={`min-h-[40px] px-3 rounded-[10px] text-xs font-medium flex items-center gap-1.5 ${
                            hasVoted
                              ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                              : 'border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--brand-primary)] cursor-pointer'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span>Dukung ({item.voteCount || 0})</span>
                        </button>
                      </div>

                      {item.publicReply && (
                        <div className="mt-2 pt-2.5 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">Balasan Tim Unsend:</strong>{' '}
                          {item.publicReply}
                        </div>
                      )}
                      {item.status === 'ditolak' && item.rejectReason && (
                        <div className="mt-2 pt-2.5 border-t border-[var(--border-subtle)] text-xs text-[var(--danger-text)]">
                          <strong>Alasan:</strong> {item.rejectReason}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
