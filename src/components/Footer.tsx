import React from 'react';
import { MapPin, PhoneCall } from 'lucide-react';
import type { AppRoute, PublicSchoolInfo } from '../types.ts';
import { LorengBackdrop } from './MaungMotifs.tsx';
import { MaungProgramLogo, SchoolIdentityLockup } from './SchoolLogo.tsx';

interface FooterProps {
  schoolInfo: PublicSchoolInfo | null;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  hasBottomBar?: boolean;
}

export const Footer: React.FC<FooterProps> = ({
  schoolInfo,
  onNavigate,
  hasBottomBar = false,
}) => {
  const schoolName = schoolInfo?.schoolName || 'SMA Negeri 1 Tasikmalaya';
  const address =
    schoolInfo?.schoolAddress ||
    'Jl. Rumah Sakit Umum No. 28, Empangsari, Kec. Tawang, Kota Tasikmalaya, Jawa Barat';
  const emergencyList = schoolInfo?.emergencyContacts || [
    { label: 'Satgas PPKSP SMAN 1 (Placeholder)', number: 'Hubungi Ruang BK / Guru Piket' },
    { label: 'Layanan Dukungan Nasional SEJIWA', number: '119 ext 8' },
  ];

  return (
    <footer
      className={`border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] ${
        hasBottomBar ? 'pb-20 md:pb-10' : 'pb-10'
      }`}
    >
      <LorengBackdrop variant="divider" />

      <div className="site-container pt-12 pb-4 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
          {/* Identitas Sekolah & Program */}
          <div className="md:col-span-4 space-y-4">
            <SchoolIdentityLockup size="footer" showWordmark />
            <div className="flex items-center gap-3 pt-1">
              <MaungProgramLogo size="sm" />
              <span className="text-xs text-[var(--text-muted)]">
                Tema Maung Pelindung · Program Sekolah Maung
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-1" strokeWidth={1.5} />
              <span>{address}</span>
            </p>
          </div>

          {/* 3 Kolom Tautan: Navigasi, Layanan, Informasi */}
          <div className="md:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-6 text-sm">
            <div className="space-y-3">
              <h2 className="eyebrow-label text-[var(--text-primary)]">Navigasi</h2>
              <ul className="space-y-1.5">
                {[
                  { label: 'Beranda', route: 'home' as AppRoute },
                  { label: 'Tentang Unsend', route: 'tentang' as AppRoute },
                  { label: 'Cara Kerja', route: 'home' as AppRoute, sectionId: 'cara-kerja' },
                  { label: 'Masuk Portal', route: 'login' as AppRoute },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route, item.sectionId)}
                      className="min-h-[36px] text-left text-[var(--text-secondary)] hover:text-[var(--brand-ink)] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="eyebrow-label text-[var(--text-primary)]">Layanan</h2>
              <ul className="space-y-1.5">
                {[
                  { label: 'Lapor Anonim', route: 'lapor' as AppRoute },
                  { label: 'Curhat ke BK', route: 'curhat-bk' as AppRoute },
                  { label: 'Cek Laporan', route: 'cek-laporan' as AppRoute },
                  { label: 'Bantuan Darurat', route: 'darurat' as AppRoute },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="min-h-[36px] text-left text-[var(--text-secondary)] hover:text-[var(--brand-ink)] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 col-span-2 sm:col-span-1">
              <h2 className="eyebrow-label text-[var(--text-primary)]">Informasi</h2>
              <ul className="space-y-1.5">
                {[
                  { label: 'Jaminan Privasi', route: 'privasi' as AppRoute },
                  { label: 'Alur Penanganan', route: 'alur-lapor' as AppRoute },
                  { label: 'FAQ & Edukasi', route: 'faq-edukasi' as AppRoute },
                  { label: 'Kritik & Saran', route: 'kritik-saran' as AppRoute },
                  { label: 'Kontak Ruang BK', route: 'kontak' as AppRoute },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="min-h-[36px] text-left text-[var(--text-secondary)] hover:text-[var(--brand-ink)] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Kotak Layanan Darurat (dari Pengaturan Admin) */}
          <div className="md:col-span-3">
            <div className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-[var(--danger-text)]">
                <PhoneCall className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <h2 className="eyebrow-label">Layanan Darurat</h2>
              </div>
              <ul className="space-y-2 text-xs">
                {emergencyList.map((item) => (
                  <li
                    key={item.label}
                    className="border-b border-[var(--border-subtle)] last:border-b-0 pb-1.5 last:pb-0"
                  >
                    <p className="font-medium text-[var(--text-primary)]">{item.label}</p>
                    <p className="font-mono-tabular text-[var(--brand-ink)] font-semibold">
                      {item.number}
                    </p>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onNavigate('darurat')}
                className="w-full min-h-[40px] px-3 rounded-[10px] border border-[var(--border-strong)] hover:bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                Buka Panduan Bantuan Segera →
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span>© 2026 Unsend · {schoolName}</span>
          <span>Silih asih, silih asah, silih asuh · Sekolah Maung</span>
        </div>
      </div>
    </footer>
  );
};
