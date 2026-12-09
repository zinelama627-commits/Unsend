import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, Info, X } from 'lucide-react';
import type { AppRoute } from '../types.ts';
import { LorengBackdrop, MaungBrandMark, MaungEyesAwaken } from './MaungMotifs.tsx';
import { SchoolLogo } from './SchoolLogo.tsx';

/* ============================================================================
 * 1. SPLASH PEMBUKA (maks 1,5 detik, sekali per sesi, bisa dilewati,
 *    otomatis mati jika prefers-reduced-motion)
 * ============================================================================ */
const SPLASH_SESSION_KEY = 'unsend_splash_seen_v2';

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [closing, setClosing] = useState(false);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setClosing(true);
    window.setTimeout(onDone, 220);
  }, [onDone]);

  useEffect(() => {
    const timer = window.setTimeout(dismiss, 1450);
    return () => window.clearTimeout(timer);
  }, [dismiss]);

  return (
    <div
      role="dialog"
      aria-label="Pembukaan Unsend Sekolah Maung SMA Negeri 1 Tasikmalaya"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 transition-opacity duration-200 ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <LorengBackdrop variant="hero" />

      <div className="relative flex flex-col items-center text-center space-y-5 max-w-md maung-fade-up">
        <SchoolLogo size="splash" />

        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-2">
            <span className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)]">
              Unsend
            </span>
            <MaungBrandMark className="w-7 h-5 text-[var(--text-primary)]" />
          </div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            SMA Negeri 1 Tasikmalaya
          </p>
          <p className="text-xs font-medium text-[var(--brand-ink)]">
            Sekolah Maung · Manusia Unggul
          </p>
        </div>

        <div className="pt-1 flex flex-col items-center gap-2">
          <MaungEyesAwaken className="w-12 h-6" />
          <p className="text-xs text-[var(--text-muted)]">
            Ruang aman Bimbingan Konseling · Tema Maung Pelindung
          </p>
        </div>

        <button
          type="button"
          onClick={dismiss}
          className="mt-2 min-h-[44px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          Lewati
        </button>
      </div>
    </div>
  );
};

export function shouldShowSplashOnBoot(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
  } catch {
    return false;
  }
}

/* ============================================================================
 * 2. PAGE HEADER KONSISTEN UNTUK SEMUA HALAMAN DALAM
 *    (Breadcrumb, judul H1 besar, 1 kalimat penjelasan, loreng halus di latar)
 * ============================================================================ */
interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  breadcrumbs: Array<{ label: string; route?: AppRoute }>;
  onNavigate: (route: AppRoute) => void;
  rightSlot?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  breadcrumbs,
  onNavigate,
  rightSlot,
}) => {
  return (
    <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <LorengBackdrop variant="header" />
      <div className="relative site-container py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="min-h-[32px] px-1 hover:text-[var(--brand-ink)] font-medium transition-colors cursor-pointer"
              >
                Beranda
              </button>
            </li>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.label}>
                  <li aria-hidden="true">
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </li>
                  <li>
                    {crumb.route && !isLast ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(crumb.route!)}
                        className="min-h-[32px] px-1 hover:text-[var(--brand-ink)] font-medium transition-colors cursor-pointer"
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span
                        aria-current={isLast ? 'page' : undefined}
                        className="font-semibold text-[var(--text-primary)]"
                      >
                        {crumb.label}
                      </span>
                    )}
                  </li>
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <p className="eyebrow-label text-[var(--brand-ink)]">{eyebrow}</p>
            <h1 className="type-h1 text-3xl sm:text-4xl lg:text-[44px] lg:leading-[52px] font-semibold text-[var(--text-primary)] headline-balance">
              {title}
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {description}
            </p>
          </div>
          {rightSlot && <div className="shrink-0">{rightSlot}</div>}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * 3. BADGE STATUS BERWARNA (WCAG AA)
 * ============================================================================ */
export type BadgeTone = 'neutral' | 'amber' | 'sage' | 'danger' | 'ink';

export const StatusBadge: React.FC<{
  label: string;
  tone?: BadgeTone;
  className?: string;
}> = ({ label, tone = 'neutral', className = '' }) => {
  const toneStyles: Record<BadgeTone, string> = {
    neutral:
      'bg-[var(--bg-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    amber:
      'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--brand-primary)]/35',
    sage: 'bg-[var(--sage-soft)] text-[var(--sage-text)] border-[var(--sage)]/35',
    danger:
      'bg-[var(--danger-soft)] text-[var(--danger-text)] border-[var(--danger)]/35',
    ink: 'bg-[#1c1b19] text-[#faf7f0] border-[#3a3630] dark:bg-[#faf7f0] dark:text-[#1c1b19]',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[8px] border text-[11px] font-semibold whitespace-nowrap ${toneStyles[tone]} ${className}`}
    >
      {label}
    </span>
  );
};

export function getReportStatusTone(status: string, isEmergency?: boolean): BadgeTone {
  if (isEmergency) return 'danger';
  if (status === 'selesai') return 'sage';
  if (status === 'ditutup') return 'neutral';
  if (status === 'dirujuk' || status === 'diteruskan_bk' || status === 'ditangani') return 'amber';
  return 'amber';
}

/* ============================================================================
 * 4. SKELETON LOADING, EMPTY STATE SVG & ERROR NOTICE
 * ============================================================================ */
export const SkeletonCard: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className = '',
}) => (
  <div className={`maung-card p-6 space-y-3 ${className}`} aria-hidden="true">
    <div className="maung-skeleton h-4 w-28" />
    <div className="maung-skeleton h-6 w-3/4" />
    {Array.from({ length: lines }).map((_, idx) => (
      <div
        key={idx}
        className={`maung-skeleton h-3.5 ${idx === lines - 1 ? 'w-2/3' : 'w-full'}`}
      />
    ))}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, message, actionLabel, onAction }) => (
  <div className="maung-card p-8 sm:p-10 text-center flex flex-col items-center space-y-4">
    {/* Small original SVG illustration (calm Maung shield & leaf) */}
    <svg
      viewBox="0 0 80 64"
      fill="none"
      className="w-16 h-13 text-[var(--text-muted)]"
      aria-hidden="true"
    >
      <rect
        x="12"
        y="10"
        width="56"
        height="44"
        rx="12"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="4 4"
      />
      <circle cx="32" cy="28" r="3" fill="#C8892B" />
      <circle cx="48" cy="28" r="3" fill="#E6B566" />
      <path
        d="M27 38C33 36.2 47 36.2 53 38"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
    <div className="space-y-1.5 max-w-md">
      <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{message}</p>
    </div>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="min-h-[44px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold transition-colors cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ErrorNotice: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="rounded-[16px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3.5 text-sm text-[var(--danger-text)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
  >
    <div className="flex items-start gap-2.5 font-medium">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[38px] px-3.5 rounded-[10px] border border-[var(--danger)]/40 bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--danger-text)] hover:opacity-90 cursor-pointer self-start sm:self-auto"
      >
        Coba Lagi
      </button>
    )}
  </div>
);

/* ============================================================================
 * 5. TOAST NOTIFICATION
 * ============================================================================ */
interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface ToastContextValue {
  showToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export const useToast = () => useContext(ToastContext);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-md pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-[14px] border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm font-medium maung-fade-up ${
              t.tone === 'error'
                ? 'bg-[var(--danger-soft)] border-[var(--danger)]/40 text-[var(--danger-text)]'
                : t.tone === 'info'
                ? 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
                : 'bg-[#1c1b19] border-[#3a3630] text-[#faf7f0] dark:bg-[#efe7d8] dark:text-[#1c1b19]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {t.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : t.tone === 'info' ? (
                <Info className="w-4 h-4 shrink-0 text-[var(--brand-primary)]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--amber)]" />
              )}
              <span className="truncate">{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Tutup notifikasi"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

/* ============================================================================
 * 6. SCROLL REVEAL HOOK (sekali saat muncul di viewport, mati jika reduced-motion)
 * ============================================================================ */
export function useScrollReveal(selector = '.maung-reveal') {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll(selector));
    if (nodes.length === 0) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [selector]);
}
