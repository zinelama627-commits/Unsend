import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, LogOut, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

export function useQuickExit(onQuickExit: () => void) {
  const lastEscTimeRef = useRef<number>(0);

  const triggerExit = useCallback(() => {
    try {
      localStorage.removeItem('unsend_anon_draft_v1');
    } catch {
      // ignore storage access issues
    }
    onQuickExit();

    try {
      if (window.top && window.top !== window.self) {
        window.top.location.replace('https://www.google.com');
        return;
      }
      window.location.replace('https://www.google.com');
    } catch {
      window.location.replace('https://id.wikipedia.org/wiki/Halaman_Utama');
    }
  }, [onQuickExit]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const now = Date.now();
      if (now - lastEscTimeRef.current <= 800) {
        lastEscTimeRef.current = 0;
        triggerExit();
      } else {
        lastEscTimeRef.current = now;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerExit]);

  return triggerExit;
}

interface QuickExitButtonProps {
  onQuickExit: () => void;
  showFloating?: boolean;
}

export const QuickExitButton: React.FC<QuickExitButtonProps> = ({
  onQuickExit,
  showFloating = false,
}) => {
  const triggerExit = useQuickExit(onQuickExit);

  if (!showFloating) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={triggerExit}
      title="Keluar cepat ke halaman netral (atau tekan Esc 2 kali)"
      aria-label="Keluar cepat ke situs netral dan kosongkan formulir"
      className="fixed bottom-[64px] md:bottom-4 right-3 md:right-4 z-40 min-h-[40px] px-3 py-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--brand-primary)] text-xs font-medium shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
    >
      <LogOut className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
      <span>Keluar Cepat</span>
    </button>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[44px] px-3.5 py-2 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-semibold flex items-center gap-1.5 hover:border-[var(--brand-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0 text-[var(--brand-primary)]" strokeWidth={1.5} />
        <span>Pasang App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] px-3 py-2 rounded-[12px] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          <span>Pasang di HP</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm maung-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  Pasang Unsend di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-[var(--text-secondary)] list-decimal pl-5">
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih{' '}
                  <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-[12px] bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[64px] md:bottom-4 left-3 md:left-4 z-40 max-w-[240px] sm:max-w-sm rounded-[16px] border border-[var(--brand-primary)]/45 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-md flex items-center gap-2"
    >
      <WifiOff className="w-4 h-4 text-[var(--brand-primary)] shrink-0" strokeWidth={1.5} />
      <span>Koneksi terputus — draf tetap tersimpan di perangkat.</span>
    </div>
  );
};
