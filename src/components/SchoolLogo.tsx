import React, { useState } from 'react';
import { MaungBrandMark } from './MaungMotifs.tsx';

export type SchoolLogoSize = 'navbar' | 'hero' | 'splash' | 'login' | 'sidebar' | 'footer';

interface SchoolLogoProps {
  size?: SchoolLogoSize;
  darkSurface?: boolean;
}

const SIZE_CLASSES: Record<SchoolLogoSize, { img: string; box: string; text: string }> = {
  navbar: {
    img: 'h-11 w-11', // 44px — berada di rentang wajib 40-48px
    box: 'h-11 min-w-[76px] max-w-[88px] px-1.5',
    text: 'text-[8px] leading-[1.15]',
  },
  sidebar: {
    img: 'h-11 w-11',
    box: 'h-11 min-w-[76px] max-w-[88px] px-1.5',
    text: 'text-[8px] leading-[1.15]',
  },
  footer: {
    img: 'h-12 w-12',
    box: 'h-12 w-[88px] px-2',
    text: 'text-[8.5px] leading-[1.15]',
  },
  login: {
    img: 'h-14 w-14',
    box: 'h-14 w-28 px-2',
    text: 'text-[9px] leading-[1.2]',
  },
  splash: {
    img: 'h-20 w-20 sm:h-24 sm:w-24',
    box: 'h-20 w-24 sm:h-24 sm:w-28 px-2.5',
    text: 'text-[10px] leading-[1.25]',
  },
  hero: {
    img: 'h-28 w-28 sm:h-36 sm:w-36',
    box: 'h-32 w-32 sm:h-36 sm:w-36 px-3',
    text: 'text-[11px] leading-[1.3]',
  },
};

/**
 * Logo resmi SMA Negeri 1 Tasikmalaya (/public/logo-sman1.png).
 * Ditampilkan apa adanya bila file ada; sebelum ada, wajib tampil slot persegi jelas berlabel
 * "LOGO SMAN 1 TASIKMALAYA" (tidak disembunyikan dan tidak dikarang).
 */
export const SchoolLogo: React.FC<SchoolLogoProps> = ({ size = 'navbar', darkSurface = false }) => {
  const [hasError, setHasError] = useState(false);
  const spec = SIZE_CLASSES[size];

  if (hasError) {
    return (
      <div
        className={`${spec.box} rounded-[12px] flex items-center justify-center text-center shrink-0 border-2 border-dashed select-none ${
          darkSurface
            ? 'border-[#E6B566]/55 bg-[#252320] text-[#FAF7F0]'
            : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
        }`}
        title="Slot Logo Resmi SMA Negeri 1 Tasikmalaya (/public/logo-sman1.png)"
        aria-label="Slot Logo SMAN 1 Tasikmalaya"
      >
        <span className={`${spec.text} font-bold tracking-[0.06em] uppercase`}>
          LOGO SMAN 1 TASIKMALAYA
        </span>
      </div>
    );
  }

  return (
    <img
      src="/logo-sman1.png"
      alt="Logo resmi SMA Negeri 1 Tasikmalaya"
      loading={size === 'hero' || size === 'splash' || size === 'navbar' ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${spec.img} object-contain shrink-0 rounded-[12px] p-1 bg-black border ${
        darkSurface
          ? 'border-[#3a3630]'
          : 'border-[var(--border-strong)]'
      }`}
    />
  );
};

/**
 * Lockup identitas wajib: Logo SMAN 1 Tasikmalaya selalu disertai nama sekolah lengkap
 * "SMA Negeri 1 Tasikmalaya" dan label kecil "Sekolah Maung · Manusia Unggul".
 */
export const SchoolIdentityLockup: React.FC<{
  size?: SchoolLogoSize;
  showWordmark?: boolean;
  darkSurface?: boolean;
  compactSub?: boolean;
}> = ({ size = 'navbar', showWordmark = true, darkSurface = false, compactSub = false }) => {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
      <SchoolLogo size={size} darkSurface={darkSurface} />
      <div className="flex flex-col leading-tight min-w-0">
        {showWordmark && (
          <div className="flex items-center gap-1.5">
            <span
              className={`font-display font-bold tracking-tight whitespace-nowrap ${
                size === 'footer' ? 'text-xl' : 'text-lg sm:text-xl'
              } ${darkSurface ? 'text-[#FAF7F0]' : 'text-[var(--text-primary)]'}`}
            >
              Unsend
            </span>
            <MaungBrandMark
              className={`w-5 h-4 shrink-0 ${
                darkSurface ? 'text-[#FAF7F0]' : 'text-[var(--text-primary)]'
              }`}
            />
          </div>
        )}
        <span
          className={`font-semibold truncate ${
            size === 'navbar' ? 'text-xs sm:text-[13px]' : 'text-sm'
          } ${darkSurface ? 'text-[#FAF7F0]' : 'text-[var(--text-primary)]'}`}
        >
          SMA Negeri 1 Tasikmalaya
        </span>
        <span
          className={`truncate ${
            compactSub ? 'text-[10px]' : 'text-[11px]'
          } font-medium ${darkSurface ? 'text-[#D4CDC0]' : 'text-[var(--text-muted)]'}`}
        >
          Sekolah Maung · Manusia Unggul
        </span>
      </div>
    </div>
  );
};

/**
 * Slot logo program Sekolah Maung (/public/logo-maung.png) — ditampilkan apa adanya bila diunggah.
 * Sebelum file ada, tampil slot persegi netral tanpa mengarang logo resmi.
 */
export const MaungProgramLogo: React.FC<{ size?: 'sm' | 'md'; darkSurface?: boolean }> = ({
  size = 'sm',
  darkSurface = false,
}) => {
  const [hasError, setHasError] = useState(false);
  const dim = size === 'md' ? 'h-12 px-2.5' : 'h-10 px-2';

  if (hasError) {
    return (
      <div
        className={`${dim} rounded-[10px] inline-flex items-center justify-center shrink-0 border border-dashed text-[9px] font-semibold tracking-[0.06em] uppercase select-none ${
          darkSurface
            ? 'border-[#514b43] bg-[#252320] text-[#D4CDC0]'
            : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
        }`}
        title="Slot Logo Sekolah Maung (/public/logo-maung.png)"
        aria-label="Placeholder Logo Sekolah Maung"
      >
        LOGO SEKOLAH MAUNG
      </div>
    );
  }

  return (
    <img
      src="/logo-maung.png"
      alt="Logo Program Sekolah Maung"
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${size === 'md' ? 'h-12 w-12' : 'h-10 w-10'} object-contain shrink-0`}
    />
  );
};
