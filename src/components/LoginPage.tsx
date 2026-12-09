import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import QRCode from 'qrcode';
import type { AppRoute, AuthUser } from '../types.ts';
import { MaungEyesLoader } from './MaungMotifs.tsx';
import { SchoolIdentityLockup } from './SchoolLogo.tsx';
import { ErrorNotice, PageHeader } from './UiPrimitives.tsx';

interface LoginPageProps {
  onSuccess: (token: string, user: AuthUser, expiresAt?: string) => void;
  onNavigate?: (route: AppRoute) => void;
}

const DEMO_ACCOUNTS = [
  { id: 'operator01', label: 'Operator Sekolah', note: 'Saring laporan, verifikasi siswa, teruskan ke BK' },
  { id: 'bk01', label: 'Guru BK (Pak Hendra)', note: 'Tangani Jalur A & B, jadwal slot, catatan privat' },
  { id: 'admin01', label: 'Admin / Wakasek', note: 'Pengaturan sekolah, template, Kritik & Saran, audit' },
  { id: 'kepsek01', label: 'Kepala Sekolah', note: 'Hanya data agregat tanpa isi laporan' },
  { id: '24251099', label: 'Siswa Fiktif (NIS)', note: 'Curhat ke BK (Jalur B) & booking jadwal konseling' },
];

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onNavigate = () => {} }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // 2FA challenge state
  const [twoFaChallenge, setTwoFaChallenge] = useState<{
    challengeToken: string;
    setupRequired: boolean;
    secretBase32?: string;
    otpauthUri?: string;
  } | null>(null);
  const [twoFaQrDataUrl, setTwoFaQrDataUrl] = useState('');
  const [twoFaCode, setTwoFaCode] = useState('');

  // Student registration fields
  const [regNis, setRegNis] = useState('');
  const [regName, setRegName] = useState('');
  const [regClass, setRegClass] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  useEffect(() => {
    if (twoFaChallenge?.otpauthUri) {
      QRCode.toDataURL(twoFaChallenge.otpauthUri, { width: 180, margin: 1 })
        .then((url) => setTwoFaQrDataUrl(url))
        .catch(() => setTwoFaQrDataUrl(''));
    } else {
      setTwoFaQrDataUrl('');
    }
  }, [twoFaChallenge]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal masuk.');
        return;
      }
      if (data.requires2fa && data.challengeToken) {
        setTwoFaChallenge({
          challengeToken: data.challengeToken,
          setupRequired: Boolean(data.setupRequired),
          secretBase32: data.secretBase32,
          otpauthUri: data.otpauthUri,
        });
        setTwoFaCode('');
        return;
      }
      onSuccess(data.token, data.user, data.expiresAt);
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFaChallenge) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: twoFaChallenge.challengeToken,
          code: twoFaCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Verifikasi 2FA gagal.');
        return;
      }
      setTwoFaChallenge(null);
      onSuccess(data.token, data.user, data.expiresAt);
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setRegSuccess('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nis: regNis,
          fullName: regName,
          className: regClass,
          password: regPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal mendaftar.');
        return;
      }
      setRegSuccess(data.message);
      setRegNis('');
      setRegName('');
      setRegClass('');
      setRegPassword('');
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="Portal Terverifikasi"
        title={mode === 'login' ? 'Masuk Staf BK & Siswa' : 'Daftar Akun Siswa (Jalur B)'}
        description="Untuk melapor tanpa nama, gunakan menu Lapor Anonim tanpa login; akun siswa baru diverifikasi Admin atau Operator terlebih dahulu."
        breadcrumbs={[{ label: mode === 'login' ? 'Masuk Portal' : 'Daftar Siswa' }]}
        onNavigate={onNavigate}
        rightSlot={
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
            <SchoolIdentityLockup size="login" showWordmark />
          </div>
        }
      />

      <div className="site-container py-10 max-w-xl mx-auto space-y-6">
        {/* Segmented Switch */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[14px]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setTwoFaChallenge(null);
              setErrorMsg('');
            }}
            className={`min-h-[44px] rounded-[10px] text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Masuk Akun
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setTwoFaChallenge(null);
              setErrorMsg('');
            }}
            className={`min-h-[44px] rounded-[10px] text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Daftar Siswa Baru
          </button>
        </div>

        {errorMsg && <ErrorNotice message={errorMsg} />}

        {regSuccess && (
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--brand-soft)] text-[var(--brand-ink)] px-4 py-3 text-sm font-medium flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{regSuccess}</span>
          </div>
        )}

        {mode === 'login' && twoFaChallenge ? (
          <form onSubmit={handleVerify2fa} className="maung-card p-6 sm:p-8 space-y-4 maung-fade-up">
            <div className="flex items-center gap-2 text-[var(--brand-ink)] font-semibold text-sm">
              <ShieldCheck className="w-5 h-5 text-[var(--brand-primary)]" />
              <span>
                {twoFaChallenge.setupRequired
                  ? 'Aktifkan Autentikasi Dua Langkah (2FA)'
                  : 'Verifikasi Dua Langkah (2FA)'}
              </span>
            </div>

            {twoFaChallenge.setupRequired && twoFaChallenge.secretBase32 && (
              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 space-y-3 text-xs">
                <p className="text-[var(--text-secondary)]">
                  Kebijakan sekolah mewajibkan 2FA staf. Pindai kode QR ini dengan aplikasi
                  Authenticator (Google Authenticator / Authy) atau masukkan kunci manual:
                </p>
                {twoFaQrDataUrl && (
                  <img
                    src={twoFaQrDataUrl}
                    alt="QR Code Autentikasi Dua Langkah"
                    loading="lazy"
                    className="w-40 h-40 rounded-xl bg-white p-2 border border-[var(--border-subtle)]"
                  />
                )}
                <p className="font-mono-tabular font-semibold text-[var(--text-primary)] break-all">
                  Kunci Manual: {twoFaChallenge.secretBase32}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="totpInput" className="block text-sm font-medium text-[var(--text-primary)]">
                Kode Autentikator 6 Angka
              </label>
              <input
                id="totpInput"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={twoFaCode}
                onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-tabular text-lg tracking-[0.25em]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTwoFaChallenge(null);
                  setErrorMsg('');
                }}
                className="min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] text-sm font-medium cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={loading || twoFaCode.length !== 6}
                className="flex-1 min-h-[48px] rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60 text-[var(--brand-on-primary)] font-semibold text-sm cursor-pointer"
              >
                {loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
              </button>
            </div>
          </form>
        ) : mode === 'login' ? (
          <form onSubmit={handleLogin} className="maung-card p-6 sm:p-8 space-y-5 maung-fade-up">
            <div className="space-y-2">
              <label htmlFor="loginId" className="block text-sm font-medium text-[var(--text-primary)]">
                ID Staf atau NIS Siswa
              </label>
              <input
                id="loginId"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Contoh: operator01, bk01, atau NIS"
                className="w-full min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="loginPass" className="block text-sm font-medium text-[var(--text-primary)]">
                Kata Sandi
              </label>
              <input
                id="loginPass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60 text-[var(--brand-on-primary)] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <MaungEyesLoader label="Memeriksa akun..." className="text-[var(--brand-on-primary)]" />
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Masuk ke Portal</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="maung-card p-6 sm:p-8 space-y-4 maung-fade-up">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="regNis" className="block text-sm font-medium text-[var(--text-primary)]">
                  NIS
                </label>
                <input
                  id="regNis"
                  type="text"
                  value={regNis}
                  onChange={(e) => setRegNis(e.target.value)}
                  placeholder="Contoh: 25261015"
                  className="w-full min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="regClass" className="block text-sm font-medium text-[var(--text-primary)]">
                  Kelas
                </label>
                <input
                  id="regClass"
                  type="text"
                  value={regClass}
                  onChange={(e) => setRegClass(e.target.value)}
                  placeholder="Contoh: XI-F4"
                  className="w-full min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="regName" className="block text-sm font-medium text-[var(--text-primary)]">
                Nama Lengkap
              </label>
              <input
                id="regName"
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Nama lengkap sesuai data sekolah"
                className="w-full min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="regPass" className="block text-sm font-medium text-[var(--text-primary)]">
                Kata Sandi (min. 8 karakter)
              </label>
              <input
                id="regPass"
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Buat kata sandi yang aman"
                className="w-full min-h-[48px] px-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60 text-[var(--brand-on-primary)] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{loading ? 'Mendaftarkan...' : 'Kirim Pendaftaran'}</span>
            </button>
          </form>
        )}

        {/* Fictional Demo Seed Switcher */}
        {mode === 'login' && (
          <section className="maung-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <UserCheck className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>Akun Seed Fiktif untuk Uji Coba Hak Akses</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Klik salah satu peran di bawah untuk mengisi ID dan kata sandi demo (
              <code className="font-mono-tabular">UnsendDemo2026!</code>) lalu tekan Masuk.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.id);
                    setPassword('UnsendDemo2026!');
                    setErrorMsg('');
                  }}
                  className="text-left p-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-muted)] transition-colors min-h-[56px] cursor-pointer"
                >
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{acc.label}</p>
                  <p className="text-xs text-[var(--text-muted)]">{acc.note}</p>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
