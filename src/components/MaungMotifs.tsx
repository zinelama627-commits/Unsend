import React from 'react';

/**
 * Original minimalist mark: dua titik amber ("mata maung") di atas garis loreng sederhana.
 */
export const MaungBrandMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-5' }) => (
  <svg
    viewBox="0 0 36 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="7.5" r="3.2" fill="#C8892B" />
    <circle cx="24" cy="7.5" r="3.2" fill="#E6B566" />
    <path
      d="M5 16.2C13 14.3 23 14.3 31 16.2"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <path
      d="M8.5 21.5C14.5 20 21.5 20 27.5 21.5"
      stroke="#C8892B"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.85"
    />
    <path
      d="M12.5 26C16 25.1 20 25.1 23.5 26"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      opacity="0.6"
    />
  </svg>
);

/**
 * Motif loreng diagonal organik tipis (opacity 4-6%) untuk latar hero, header halaman, dan pembatas bagian.
 */
export const LorengBackdrop: React.FC<{ className?: string; variant?: 'hero' | 'header' | 'divider' }> = ({
  className = '',
  variant = 'hero',
}) => {
  if (variant === 'divider') {
    return (
      <div
        aria-hidden="true"
        className={`relative w-full h-5 overflow-hidden select-none pointer-events-none ${className}`}
      >
        <svg
          viewBox="0 0 1200 24"
          preserveAspectRatio="none"
          className="w-full h-full opacity-[0.06] text-[var(--text-primary)]"
        >
          <path
            d="M0 14C160 4 320 20 480 12C640 4 820 20 1000 10C1080 6 1140 10 1200 14"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M40 20C210 10 380 22 540 16C710 10 880 22 1160 12"
            stroke="#C8892B"
            strokeWidth="1.5"
            fill="none"
          />
        </svg>
      </div>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={variant === 'header' ? '0 0 800 160' : '0 0 960 420'}
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none absolute inset-0 w-full h-full opacity-[0.05] dark:opacity-[0.06] text-[var(--text-primary)] ${className}`}
    >
      <path
        d="M-60 95C110 25 250 140 440 48C610 -32 780 98 1020 12"
        stroke="currentColor"
        strokeWidth="16"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M-20 185C150 112 310 220 500 122C675 34 830 158 1030 78"
        stroke="#C8892B"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M10 278C190 212 365 305 555 212C730 128 870 232 1040 160"
        stroke="currentColor"
        strokeWidth="13"
        strokeLinecap="round"
        fill="none"
      />
      {variant === 'hero' && (
        <path
          d="M60 368C240 310 420 392 610 302C770 226 895 316 1050 245"
          stroke="#C8892B"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
};

/**
 * Loading state: dua titik amber berkedip pelan seperti mata maung penjaga.
 */
export const MaungEyesLoader: React.FC<{ label?: string; className?: string }> = ({
  label = 'Memuat...',
  className = '',
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`inline-flex items-center gap-3 text-sm text-[var(--text-muted)] ${className}`}
  >
    <svg
      viewBox="0 0 36 16"
      className="w-7 h-3.5 shrink-0"
      aria-hidden="true"
    >
      <ellipse cx="10" cy="8" rx="4" ry="4" fill="#C8892B" className="maung-eye-blink" />
      <ellipse cx="26" cy="8" rx="4" ry="4" fill="#E6B566" className="maung-eye-blink" />
    </svg>
    <span>{label}</span>
  </div>
);

/**
 * Animasi dua titik amber "terbuka" setelah laporan anonim terkirim.
 */
export const MaungEyesAwaken: React.FC<{ className?: string }> = ({ className = 'w-12 h-6' }) => (
  <svg viewBox="0 0 48 20" className={className} aria-hidden="true">
    <ellipse cx="14" cy="10" rx="5.2" ry="5.2" fill="#C8892B" className="maung-eye-open" />
    <ellipse cx="34" cy="10" rx="5.2" ry="5.2" fill="#E6B566" className="maung-eye-open" />
  </svg>
);

/**
 * Siluet maung abstrak orisinal (bukan kartun, bukan logo resmi) untuk Halaman Privasi & Keamanan.
 */
export const MaungGuardianMark: React.FC<{ className?: string }> = ({ className = 'w-14 h-12' }) => (
  <svg
    viewBox="0 0 72 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M16 14L23 6L30 14C34 13 38 13 42 14L49 6L56 14C60 21 59 33 52 40C47 45 41 48 36 48C31 48 25 45 20 40C13 33 12 21 16 14Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle cx="28" cy="26" r="2.8" fill="#C8892B" />
    <circle cx="44" cy="26" r="2.8" fill="#E6B566" />
    <path d="M21 34C27 32 31 32 36 33C41 32 45 32 51 34" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
    <path d="M25 39C31 38 41 38 47 39" stroke="#C8892B" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
  </svg>
);
