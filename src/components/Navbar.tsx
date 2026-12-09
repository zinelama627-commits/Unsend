import React, { useState } from 'react';
import {
  AlertTriangle,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircleHeart,
  Moon,
  Search,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import type { AppRoute, AuthUser } from '../types.ts';
import { PWAInstallButton, useQuickExit } from './SafetyAndPwaWidgets.tsx';
import { MaungProgramLogo, SchoolIdentityLockup } from './SchoolLogo.tsx';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onQuickExit: () => void;
  user: AuthUser | null;
  onLogout: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const FEATURE_BOTTOM_NAV_ROUTES: AppRoute[] = [
  'lapor',
  'curhat-bk',
  'cek-laporan',
  'kritik-saran',
  'tentang',
  'privasi',
  'faq-edukasi',
  'kontak',
  'alur-lapor',
  'darurat',
];

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onNavigate,
  onQuickExit,
  user,
  onLogout,
  isDark,
  onToggleTheme,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const triggerQuickExit = useQuickExit(onQuickExit);

  const menuLinks: Array<{ label: string; route: AppRoute; sectionId?: string }> = [
    { label: 'Beranda', route: 'home' },
    { label: 'Tentang', route: 'tentang' },
    { label: 'Layanan', route: 'home', sectionId: 'layanan' },
    { label: 'Cara Kerja', route: 'home', sectionId: 'cara-kerja' },
    { label: 'Privasi', route: 'privasi' },
    { label: 'FAQ', route: 'faq-edukasi' },
    { label: 'Kritik & Saran', route: 'kritik-saran' },
    { label: 'Kontak', route: 'kontak' },
  ];

  const mobileMoreItems: Array<{ route: AppRoute; label: string }> = [
    { route: 'tentang', label: 'Tentang Unsend' },
    { route: 'alur-lapor', label: 'Setelah Aku Lapor?' },
    { route: 'privasi', label: 'Privasi & Keamanan' },
    { route: 'faq-edukasi', label: 'FAQ & Edukasi' },
    { route: 'kritik-saran', label: 'Kritik & Saran' },
    { route: 'kontak', label: 'Kontak Ruang BK' },
    { route: 'darurat', label: 'Butuh Bantuan Segera?' },
  ];

  const handleGo = (route: AppRoute, sectionId?: string) => {
    setDrawerOpen(false);
    setMoreOpen(false);
    onNavigate(route, sectionId);
  };

  const showMobileBottomBar = FEATURE_BOTTOM_NAV_ROUTES.includes(currentRoute);
  const isMoreActive = [
    'tentang',
    'alur-lapor',
    'privasi',
    'faq-edukasi',
    'kritik-saran',
    'kontak',
    'darurat',
    'login',
  ].includes(currentRoute);

  return (
    <>
      {/* 2. TOP BAR TIPIS */}
      <div className="bg-[#1C1B19] text-[#FAF7F0] border-b border-[#3a3630]">
        <div className="site-container min-h-[38px] py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] sm:text-xs">
          <p className="text-[#D4CDC0] font-medium truncate max-w-full">
            Layanan Bimbingan Konseling SMA Negeri 1 Tasikmalaya · Sekolah Maung
          </p>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 ml-auto">
            <button
              type="button"
              onClick={() => handleGo('darurat')}
              className="inline-flex items-center gap-1.5 text-[#E6B566] hover:text-[#FAF7F0] font-semibold transition-colors cursor-pointer py-1"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>Butuh bantuan segera?</span>
            </button>

            <span className="h-3 w-px bg-[#3a3630]" aria-hidden="true" />

            <button
              type="button"
              onClick={triggerQuickExit}
              title="Keluar cepat ke situs netral (atau tekan Esc 2x)"
              className="inline-flex items-center gap-1 text-[#D4CDC0] hover:text-[#FAF7F0] font-medium transition-colors cursor-pointer py-1"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>Keluar Cepat</span>
              <span className="hidden md:inline font-mono-tabular text-[10px] opacity-75">
                (Esc 2x)
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. NAVBAR STICKY */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-md">
        <div className="site-container min-h-[68px] py-2 flex items-center justify-between gap-3 lg:gap-4">
          {/* Kiri: Logo SMAN 1 (44px) + SMA Negeri 1 Tasikmalaya + Sekolah Maung · Manusia Unggul */}
          <button
            type="button"
            onClick={() => handleGo('home')}
            className="text-left min-h-[44px] shrink-0 rounded-xl cursor-pointer focus-visible:outline-2"
          >
            <SchoolIdentityLockup size="navbar" showWordmark compactSub />
          </button>

          {/* Tengah: Menu Utama Desktop */}
          <nav className="hidden xl:flex items-center gap-4 2xl:gap-5" aria-label="Navigasi utama">
            {menuLinks.map((item) => {
              const active = !item.sectionId && currentRoute === item.route;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleGo(item.route, item.sectionId)}
                  className={`min-h-[44px] px-0.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer ${
                    active
                      ? 'border-[var(--brand-primary)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Kanan: Theme, CTA Utama Lapor Sekarang, Account / Hamburger */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden 2xl:block">
              <PWAInstallButton />
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Moon className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => handleGo(user.role === 'student' ? 'curhat-bk' : 'dashboard')}
                className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user.role === 'student' ? 'Ruang Curhat' : 'Dashboard BK'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleGo('login')}
                className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-[12px] border border-[var(--border-strong)] hover:bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk
              </button>
            )}

            {/* Primary CTA — Selalu terlihat baik di desktop maupun HP */}
            <button
              type="button"
              onClick={() => handleGo('lapor')}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Lapor Sekarang
            </button>

            {/* Hamburger Menu untuk layar < xl */}
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-expanded={drawerOpen}
              aria-label="Buka menu navigasi"
              className="xl:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              {drawerOpen ? (
                <X className="w-5 h-5" strokeWidth={1.6} />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </div>

        {/* Hamburger Navigation Drawer (< xl) */}
        {drawerOpen && (
          <div className="xl:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-lg maung-fade-up">
            <nav aria-label="Menu navigasi seluler" className="site-container py-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {menuLinks.map((item) => {
                  const active = !item.sectionId && currentRoute === item.route;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleGo(item.route, item.sectionId)}
                      className={`w-full text-left px-4 min-h-[44px] rounded-[12px] text-sm font-medium flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--brand-ink)] font-semibold border border-[var(--border-subtle)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleGo('curhat-bk')}
                  className="w-full text-left px-4 min-h-[44px] rounded-[12px] text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] flex items-center cursor-pointer"
                >
                  Curhat ke BK
                </button>
                <button
                  type="button"
                  onClick={() => handleGo('cek-laporan')}
                  className="w-full text-left px-4 min-h-[44px] rounded-[12px] text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] flex items-center cursor-pointer"
                >
                  Cek Status Laporan
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PWAInstallButton />
                  <MaungProgramLogo size="sm" />
                </div>

                <div className="flex items-center gap-2">
                  {user ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleGo(user.role === 'student' ? 'curhat-bk' : 'dashboard')
                        }
                        className="min-h-[44px] px-4 rounded-[12px] bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer"
                      >
                        {user.role === 'student' ? 'Ruang Curhat' : 'Dashboard BK'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          onLogout();
                        }}
                        className="min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] text-sm font-medium text-[var(--text-primary)] cursor-pointer"
                      >
                        Keluar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleGo('login')}
                      className="min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
                    >
                      Masuk Staf / Siswa
                    </button>
                  )}
                </div>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Navigasi Bawah HP HANYA di halaman fitur/dalam, BUKAN di Landing Page */}
      {showMobileBottomBar && (
        <nav
          aria-label="Navigasi fitur seluler"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-md"
        >
          <div className="grid grid-cols-5 h-14 items-center">
            {[
              { route: 'home' as AppRoute, label: 'Beranda', Icon: Home },
              { route: 'lapor' as AppRoute, label: 'Lapor', Icon: Shield },
              { route: 'curhat-bk' as AppRoute, label: 'Curhat', Icon: MessageCircleHeart },
              { route: 'cek-laporan' as AppRoute, label: 'Cek Laporan', Icon: Search },
            ].map(({ route, label, Icon }) => {
              const active = currentRoute === route && !moreOpen;
              return (
                <button
                  key={route}
                  type="button"
                  onClick={() => handleGo(route)}
                  className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--brand-ink)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] ${active ? 'text-[var(--brand-primary)]' : ''}`}
                    strokeWidth={active ? 2 : 1.5}
                  />
                  <span className="truncate max-w-[68px]">{label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                moreOpen || isMoreActive
                  ? 'text-[var(--brand-ink)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid
                className={`w-[18px] h-[18px] ${
                  moreOpen || isMoreActive ? 'text-[var(--brand-primary)]' : ''
                }`}
                strokeWidth={moreOpen || isMoreActive ? 2 : 1.5}
              />
              <span>Lainnya</span>
            </button>
          </div>
        </nav>
      )}

      {/* Bottom Sheet Menu Lainnya di HP (halaman fitur) */}
      {showMobileBottomBar && moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 flex items-end bg-black/45 backdrop-blur-[1px]"
          onClick={() => setMoreOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[20px] border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 pt-3 pb-20 space-y-3 shadow-xl maung-fade-up"
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto" />
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-semibold text-[var(--text-primary)]">
                Informasi & Layanan
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Tutup menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {mobileMoreItems.map((item) => {
                const active = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleGo(item.route)}
                    className={`w-full text-left px-4 min-h-[44px] rounded-[12px] text-sm font-medium flex items-center cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--brand-ink)] font-semibold border border-[var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
