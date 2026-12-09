import { useCallback, useEffect, useState } from 'react';
import { AnonReportWizard } from './components/AnonReportWizard.tsx';
import { CurhatPortalPage } from './components/CurhatPortalPage.tsx';
import { FeedbackPage } from './components/FeedbackPage.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './components/HomePage.tsx';
import {
  AboutPage,
  ContactPage,
  EmergencyHelpPage,
  FaqEducationPage,
  PrivacySecurityPage,
  ReportTimelinePage,
} from './components/InfoPages.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { Navbar } from './components/Navbar.tsx';
import { OfflineIndicator, QuickExitButton } from './components/SafetyAndPwaWidgets.tsx';
import { StaffDashboard } from './components/StaffDashboard.tsx';
import { TrackReportPage } from './components/TrackReportPage.tsx';
import {
  SplashScreen,
  ToastProvider,
  shouldShowSplashOnBoot,
} from './components/UiPrimitives.tsx';
import type { AppRoute, AuthUser, PublicSchoolInfo } from './types.ts';

const ROUTE_TO_PATH: Record<AppRoute, string> = {
  home: '/',
  tentang: '/tentang',
  lapor: '/lapor',
  'curhat-bk': '/curhat',
  'cek-laporan': '/cek-laporan',
  'kritik-saran': '/kritik-saran',
  privasi: '/privasi',
  'alur-lapor': '/alur-lapor',
  'faq-edukasi': '/faq',
  kontak: '/kontak',
  darurat: '/darurat',
  login: '/masuk',
  dashboard: '/dashboard',
};

function pathToRoute(pathname: string): AppRoute {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/':
      return 'home';
    case '/tentang':
      return 'tentang';
    case '/lapor':
      return 'lapor';
    case '/curhat':
    case '/curhat-bk':
      return 'curhat-bk';
    case '/cek-laporan':
      return 'cek-laporan';
    case '/kritik-saran':
      return 'kritik-saran';
    case '/privasi':
      return 'privasi';
    case '/alur-lapor':
      return 'alur-lapor';
    case '/faq':
    case '/faq-edukasi':
      return 'faq-edukasi';
    case '/kontak':
      return 'kontak';
    case '/darurat':
      return 'darurat';
    case '/masuk':
    case '/login':
      return 'login';
    case '/dashboard':
      return 'dashboard';
    default:
      return 'home';
  }
}

const FEATURE_ROUTES_WITH_BOTTOM_BAR: AppRoute[] = [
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

function AppShell() {
  const [route, setRoute] = useState<AppRoute>(() => pathToRoute(window.location.pathname));
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    return pathToRoute(window.location.pathname) === 'home' && shouldShowSplashOnBoot();
  });
  const [prefillTicket, setPrefillTicket] = useState('');
  const [schoolInfo, setSchoolInfo] = useState<PublicSchoolInfo | null>(null);
  const [exitEpoch, setExitEpoch] = useState(0);

  // Auth token kept strictly in React memory (never persisted in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState('');

  // Light / Dark theme state synced with .dark on <html>
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('unsend_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('unsend_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Sync browser back/forward button
  useEffect(() => {
    const onPopState = () => {
      setRoute(pathToRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const fetchSchoolInfo = useCallback(() => {
    fetch('/api/public/info')
      .then((r) => r.json())
      .then((d) => setSchoolInfo(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchSchoolInfo();
  }, [fetchSchoolInfo]);

  const navigate = useCallback(
    (nextRoute: AppRoute, sectionId?: string) => {
      if (route === 'dashboard' && nextRoute !== 'dashboard') {
        fetchSchoolInfo();
      }
      setSessionNotice('');
      setRoute(nextRoute);

      const targetPath = ROUTE_TO_PATH[nextRoute] || '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }

      if (sectionId) {
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [route, fetchSchoolInfo]
  );

  // Automatic session expiration monitor
  useEffect(() => {
    if (!authToken || !sessionExpiresAt) return;
    const expMs = new Date(sessionExpiresAt).getTime();
    const delay = expMs - Date.now();
    if (delay <= 0) {
      setAuthToken(null);
      setAuthUser(null);
      setSessionExpiresAt(null);
      setSessionNotice('Sesi masuk telah berakhir otomatis demi keamanan. Silakan masuk kembali.');
      navigate('login');
      return;
    }
    const timer = window.setTimeout(() => {
      setAuthToken(null);
      setAuthUser(null);
      setSessionExpiresAt(null);
      setSessionNotice('Sesi masuk telah berakhir otomatis demi keamanan. Silakan masuk kembali.');
      navigate('login');
    }, delay);
    return () => window.clearTimeout(timer);
  }, [authToken, sessionExpiresAt, navigate]);

  const handleOpenTicket = (ticketCode: string) => {
    setPrefillTicket(ticketCode);
    navigate('cek-laporan');
  };

  const handleLoginSuccess = (token: string, user: AuthUser, expiresAt?: string) => {
    setAuthToken(token);
    setAuthUser(user);
    setSessionExpiresAt(expiresAt || null);
    setSessionNotice('');
    navigate(user.role === 'student' ? 'curhat-bk' : 'dashboard');
  };

  const handleRefreshSession = async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.token) {
        setAuthToken(data.token);
        setSessionExpiresAt(data.expiresAt || null);
      }
    } catch {
      // ignore network error
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAuthUser(null);
    setSessionExpiresAt(null);
    navigate('home');
  };

  const handleQuickExit = useCallback(() => {
    setAuthToken(null);
    setAuthUser(null);
    setSessionExpiresAt(null);
    setPrefillTicket('');
    setExitEpoch((n) => n + 1);
    setRoute('home');
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  const isStaffWorkspace =
    route === 'dashboard' && Boolean(authToken && authUser && authUser.role !== 'student');

  if (isStaffWorkspace && authToken && authUser) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[var(--brand-primary)] focus:text-[var(--brand-on-primary)] focus:text-sm focus:font-semibold"
        >
          Lewati ke konten utama
        </a>
        <StaffDashboard
          token={authToken}
          user={authUser}
          sessionExpiresAt={sessionExpiresAt}
          onRefreshSession={handleRefreshSession}
          onNavigateHome={() => navigate('home')}
          onLogout={handleLogout}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
        />
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[var(--brand-primary)] focus:text-[var(--brand-on-primary)] focus:text-sm focus:font-semibold"
      >
        Lewati ke konten utama
      </a>

      <Navbar
        currentRoute={route}
        onNavigate={navigate}
        onQuickExit={handleQuickExit}
        user={authUser}
        onLogout={handleLogout}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main id="main-content" className="flex-1">
        {sessionNotice && (
          <div className="site-container pt-6">
            <div
              role="alert"
              className="maung-card px-4 py-3 text-sm font-medium text-[var(--text-primary)] max-w-2xl mx-auto"
            >
              {sessionNotice}
            </div>
          </div>
        )}

        {route === 'home' && (
          <HomePage schoolInfo={schoolInfo} onNavigate={navigate} />
        )}
        {route === 'tentang' && <AboutPage onNavigate={navigate} />}
        {route === 'lapor' && (
          <AnonReportWizard
            key={`lapor-${exitEpoch}`}
            schoolInfo={schoolInfo}
            onNavigate={navigate}
            onOpenTicket={handleOpenTicket}
          />
        )}
        {route === 'cek-laporan' && (
          <TrackReportPage
            key={`track-${exitEpoch}`}
            initialTicketCode={prefillTicket}
            onNavigate={navigate}
          />
        )}
        {route === 'curhat-bk' && (
          <CurhatPortalPage
            key={`curhat-${exitEpoch}`}
            token={authToken}
            user={authUser}
            onNavigate={navigate}
          />
        )}
        {route === 'kritik-saran' && (
          <FeedbackPage key={`fb-${exitEpoch}`} onNavigate={navigate} />
        )}
        {route === 'privasi' && <PrivacySecurityPage onNavigate={navigate} />}
        {route === 'alur-lapor' && <ReportTimelinePage onNavigate={navigate} />}
        {route === 'faq-edukasi' && <FaqEducationPage onNavigate={navigate} />}
        {route === 'kontak' && (
          <ContactPage schoolInfo={schoolInfo} onNavigate={navigate} />
        )}
        {route === 'darurat' && (
          <EmergencyHelpPage schoolInfo={schoolInfo} onNavigate={navigate} />
        )}
        {route === 'login' && (
          <LoginPage onSuccess={handleLoginSuccess} onNavigate={navigate} />
        )}
        {route === 'dashboard' &&
          (authToken && authUser && authUser.role === 'student' ? (
            <CurhatPortalPage
              token={authToken}
              user={authUser}
              onNavigate={navigate}
            />
          ) : (
            <LoginPage onSuccess={handleLoginSuccess} onNavigate={navigate} />
          ))}
      </main>

      <Footer
        schoolInfo={schoolInfo}
        onNavigate={navigate}
        hasBottomBar={FEATURE_ROUTES_WITH_BOTTOM_BAR.includes(route)}
      />
      <OfflineIndicator />
      <QuickExitButton
        onQuickExit={handleQuickExit}
        showFloating={route === 'lapor' || route === 'curhat-bk' || route === 'cek-laporan'}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppShell />
    </ToastProvider>
  );
}
