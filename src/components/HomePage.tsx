import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Clock,
  EyeOff,
  FileCheck2,
  HeartHandshake,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  MessageCircleHeart,
  Rocket,
  Scale,
  ServerOff,
  Shield,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AppRoute, FeedbackItem, PublicSchoolInfo } from '../types.ts';
import { FEEDBACK_CATEGORY_LABELS, FEEDBACK_STATUS_LABELS } from '../utils/format.ts';
import { LorengBackdrop, MaungBrandMark, MaungGuardianMark } from './MaungMotifs.tsx';
import { MaungProgramLogo, SchoolLogo } from './SchoolLogo.tsx';
import { EmptyState, SkeletonCard, StatusBadge, useScrollReveal } from './UiPrimitives.tsx';

interface HomePageProps {
  schoolInfo: PublicSchoolInfo | null;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

const LANDING_FAQS = [
  {
    q: 'Apakah Guru BK atau terlapor bisa mengetahui identitas saya di Jalur Lapor Anonim?',
    a: 'Tidak dari sistem. Jalur Lapor Anonim tidak meminta nama, akun, dan tidak menyimpan alamat IP atau informasi perangkatmu. Kamu hanya dikenali lewat Kode Tiket acak. Namun ingat, isi ceritamu bisa memberi petunjuk tentang siapa kamu, jadi tulis seperlunya.',
  },
  {
    q: 'Bagaimana jika saya lupa Kode Tiket atau PIN 6 angka?',
    a: 'Karena kami memang tidak menyimpan identitas atau kontak pelapor di Jalur Anonim, sistem tidak dapat memulihkan Kode Tiket maupun PIN yang hilang. Segera salin atau unduh gambar kode setelah laporan terkirim.',
  },
  {
    q: 'Saya tidak memiliki saksi yang berani disebut. Apakah laporan tetap diterima?',
    a: 'Ya, laporan tetap diterima. Pada langkah keempat, pilih “Aku belum punya saksi” agar laporan masuk dengan penanda “Butuh penelusuran tambahan” untuk ditindaklanjuti tim BK dengan hati-hati.',
  },
  {
    q: 'Apakah pihak terlapor langsung diberi sanksi begitu laporan dikirim?',
    a: 'Tidak. Terlapor dilindungi sampai ada verifikasi cermat oleh Guru BK melalui saksi, bukti, dan observasi aman. Sekolah mengedepankan pendekatan yang adil, mendidik, dan memulihkan.',
  },
  {
    q: 'Apa perbedaan utama antara Lapor Anonim dan Curhat ke BK?',
    a: 'Lapor Anonim (Jalur A) diperuntukkan bagi kejadian yang melibatkan orang lain seperti perundungan, ancaman, atau pemalakan tanpa login. Curhat ke BK (Jalur B) menggunakan akun siswa terverifikasi karena ditujukan untuk konseling pribadi dan penjadwalan tatap muka atau chat.',
  },
  {
    q: 'Apakah foto bukti yang saya unggah menyimpan data lokasi HP saya?',
    a: 'Tidak. Sebelum berkas bukti disimpan di server, sistem otomatis menghapus metadata EXIF (seperti merek perangkat dan koordinat GPS) dari gambar JPG, PNG, maupun WebP.',
  },
  {
    q: 'Berapa lama laporan atau curhat saya akan ditanggapi?',
    a: 'Laporan bertanda Darurat mendapat prioritas segera. Laporan biasa dan permintaan curhat ditargetkan mendapat tanggapan awal maksimal 2 hari kerja pada jam layanan BK.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ schoolInfo, onNavigate }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [roadmapItems, setRoadmapItems] = useState<FeedbackItem[]>([]);
  const [loadingRoadmap, setLoadingRoadmap] = useState(true);

  useScrollReveal('.maung-reveal');

  useEffect(() => {
    let active = true;
    setLoadingRoadmap(true);
    fetch('/api/feedback/public')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const list = ((data.items || []) as FeedbackItem[])
          .filter((it) => ['direncanakan', 'dikerjakan', 'selesai'].includes(it.status))
          .sort((a, b) => (b.voteCount || 0) - (a.voteCount || 0))
          .slice(0, 3);
        setRoadmapItems(list);
      })
      .catch(() => {
        if (active) setRoadmapItems([]);
      })
      .finally(() => {
        if (active) setLoadingRoadmap(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rawWa = (schoolInfo?.bkWhatsapp || '').replace(/[^\d]/g, '');
  const waHref = rawWa
    ? `https://wa.me/${rawWa}?text=${encodeURIComponent(
        'Halo Bapak/Ibu Guru BK SMAN 1 Tasikmalaya, saya ingin menghubungi layanan BK melalui Unsend.'
      )}`
    : '';
  const bkEmail = schoolInfo?.bkEmail || 'bk-placeholder@sman1tasikmalaya.sch.id';
  const schoolAddress =
    schoolInfo?.schoolAddress ||
    'Jl. Rumah Sakit Umum No. 28, Empangsari, Kec. Tawang, Kota Tasikmalaya, Jawa Barat';
  const mapHref = `https://maps.google.com/?q=${encodeURIComponent(
    'SMA Negeri 1 Tasikmalaya Jl. Rumah Sakit Umum No. 28'
  )}`;

  return (
    <div className="w-full">
      {/* 4. HERO (Ivory) */}
      <section className="relative overflow-hidden bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)]">
        <LorengBackdrop variant="hero" />

        <div className="relative site-container py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Kolom Kiri (7 kolom) */}
            <div className="lg:col-span-7 space-y-6 maung-fade-up">
              <div className="space-y-3">
                <p className="eyebrow-label text-[var(--brand-ink)]">Sampurasun,</p>
                <h1 className="type-h1 font-semibold text-[var(--text-primary)]">
                  Unggul itu juga soal berani bercerita.
                </h1>
              </div>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-[1.65] max-w-2xl">
                Unsend adalah layanan resmi Bimbingan Konseling SMA Negeri 1 Tasikmalaya agar kamu
                memiliki ruang aman untuk bercerita. Kamu bisa melapor secara anonim maupun
                berkonsultasi dengan Guru BK secara tenang, terlindungi, dan tanpa rasa takut.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('lapor')}
                  className="min-h-[48px] px-6 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Lapor Anonim</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('curhat-bk')}
                  className="min-h-[48px] px-6 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Curhat ke BK</span>
                  <MessageCircleHeart className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.5} />
                </button>
              </div>

              {/* Tiga indikator kepercayaan (bersih tanpa gaya pil berlebihan) */}
              <ul className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                <li className="inline-flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-[var(--brand-primary)] shrink-0" strokeWidth={1.5} />
                  <span>Tanpa nama</span>
                </li>
                <li className="inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[var(--brand-primary)] shrink-0" strokeWidth={1.5} />
                  <span>Dijaga kerahasiaannya</span>
                </li>
                <li className="inline-flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[var(--brand-primary)] shrink-0" strokeWidth={1.5} />
                  <span>Ditangani guru BK</span>
                </li>
              </ul>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('cek-laporan')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--brand-ink)] hover:underline min-h-[36px] cursor-pointer"
                >
                  <span>Sudah punya Kode Tiket? Pantau laporanmu di sini</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Kolom Kanan (5 kolom): Lencana Logo SMAN 1 + Loreng + Dua Titik Amber */}
            <div className="lg:col-span-5 maung-fade-up">
              <div className="maung-card relative overflow-hidden p-7 sm:p-9 flex flex-col items-center text-center space-y-5">
                <LorengBackdrop variant="header" />

                <div className="relative flex items-center gap-2">
                  <MaungBrandMark className="w-8 h-6 text-[var(--text-primary)]" />
                  <span className="eyebrow-label text-[var(--brand-ink)]">Maung Pelindung</span>
                </div>

                <div className="relative p-4 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-sm">
                  <SchoolLogo size="hero" />
                </div>

                <div className="relative space-y-1">
                  <p className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
                    SMA Negeri 1 Tasikmalaya
                  </p>
                  <p className="text-xs sm:text-sm font-medium text-[var(--brand-ink)]">
                    Sekolah Maung · Manusia Unggul
                  </p>
                </div>

                <div className="relative pt-3 border-t border-[var(--border-subtle)] w-full flex items-center justify-between gap-3 text-left">
                  <div className="text-xs text-[var(--text-secondary)]">
                    <p className="font-semibold text-[var(--text-primary)]">Portal Resmi BK</p>
                    <p>Program Sekolah Maung Jawa Barat</p>
                  </div>
                  <MaungProgramLogo size="sm" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PITA NILAI (Sand) — Tanpa angka statistik karangan */}
      <section className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <div className="site-container py-8 sm:py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <div className="flex items-start gap-3.5">
              <Lock className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-1" strokeWidth={1.5} />
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Anonim by design
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                  Jalur Lapor Anonim dirancang tanpa kolom nama, tanpa akun, dan tanpa menyimpan IP.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <ShieldCheck className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-1" strokeWidth={1.5} />
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Ditinjau Operator terlatih
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                  Setiap laporan disaring dengan tenang sebelum diteruskan untuk ditangani Guru BK.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Clock className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-1" strokeWidth={1.5} />
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Respons target 2 hari kerja
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                  Kondisi darurat mendapat prioritas segera, laporan reguler ditinjau maksimal 2 hari kerja.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. TENTANG UNSEND (Ivory) */}
      <section id="tentang" className="bg-[var(--bg-canvas)] section-pad scroll-mt-20">
        <div className="site-container space-y-10 maung-reveal">
          <div className="max-w-2xl space-y-2.5">
            <p className="eyebrow-label text-[var(--brand-ink)]">Tentang Unsend</p>
            <h2 className="type-h2 font-semibold text-[var(--text-primary)]">
              Manusia unggul tidak harus selalu kuat sendirian
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Sekolah yang sehat memberi tempat bagi siswanya untuk bersuara sebelum luka menjadi
              terlalu berat.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 space-y-4 text-base text-[var(--text-secondary)] leading-[1.7] flex flex-col justify-between">
              <div className="space-y-4">
                <p>
                  Banyak siswa memilih memendam pengalaman perundungan, tekanan pertemanan, atau
                  kecemasan akademik karena bingung harus mulai dari mana atau khawatir identitasnya
                  diketahui orang lain.
                </p>
                <p>
                  Sebagai bagian dari{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">
                    Sekolah Maung (Manusia Unggul) SMA Negeri 1 Tasikmalaya
                  </strong>
                  , Unsend hadir mendampingi siswa dengan prinsip Maung Pelindung: tenang, kuat
                  menjaga rahasia, dan mengutamakan pemulihan tanpa menghakimi.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('tentang')}
                  className="min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Tentang Sekolah Maung & Unsend</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 maung-card p-8 sm:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <MaungBrandMark className="w-8 h-6 text-[var(--text-primary)]" />
                <p className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-snug headline-balance">
                  “Meminta bantuan adalah tanda kuat.”
                </p>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-4">
                Bimbingan Konseling SMAN 1 Tasikmalaya percaya bahwa kesehatan jiwa sama pentingnya
                dengan capaian akademik.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. LAYANAN (Sand) */}
      <section id="layanan" className="bg-[var(--bg-surface)] section-pad border-y border-[var(--border-subtle)] scroll-mt-20">
        <div className="site-container space-y-10 maung-reveal">
          <div className="max-w-2xl space-y-2.5">
            <p className="eyebrow-label text-[var(--brand-ink)]">Layanan Bimbingan Konseling</p>
            <h2 className="type-h2 font-semibold text-[var(--text-primary)]">
              Pilih ruang yang paling nyaman untukmu
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Dua jalur resmi disiapkan agar kamu bisa melapor tanpa nama atau berkonsultasi langsung
              sesuai kebutuhan.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
            {/* Kartu 1: Lapor Anonim */}
            <article className="maung-card-elevated maung-card-hover p-7 sm:p-9 flex flex-col justify-between gap-7">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="w-12 h-12 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                    <Shield className="w-6 h-6" strokeWidth={1.5} />
                  </div>
                  <StatusBadge label="Jalur A · Tanpa Akun" tone="amber" />
                </div>

                <div className="space-y-2">
                  <h3 className="type-h3 font-semibold text-[var(--text-primary)]">
                    Lapor Anonim
                  </h3>
                  <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                    Laporkan kejadian yang melibatkan pihak lain secara rahasia tanpa menuliskan nama
                    atau masuk akun siswa.
                  </p>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                  <p className="eyebrow-label text-[var(--text-muted)]">Cocok untuk:</p>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    <li>• Perundungan fisik, verbal, sosial, maupun siber</li>
                    <li>• Pemalakan, ancaman, atau pengucilan di lingkungan sekolah</li>
                    <li>• Pelecehan, kekerasan seksual, diskriminasi, dan penyalahgunaan zat</li>
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('lapor')}
                className="w-full min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Mulai Lapor Anonim</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </article>

            {/* Kartu 2: Curhat ke BK */}
            <article className="maung-card-elevated maung-card-hover p-7 sm:p-9 flex flex-col justify-between gap-7">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="w-12 h-12 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--sage-text)] flex items-center justify-center shrink-0">
                    <MessageCircleHeart className="w-6 h-6" strokeWidth={1.5} />
                  </div>
                  <StatusBadge label="Jalur B · Siswa Terverifikasi" tone="sage" />
                </div>

                <div className="space-y-2">
                  <h3 className="type-h3 font-semibold text-[var(--text-primary)]">
                    Curhat ke BK
                  </h3>
                  <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                    Masuk dengan akun siswa agar Guru BK dapat mendampingimu lewat chat daring atau
                    janji tatap muka di ruang BK.
                  </p>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                  <p className="eyebrow-label text-[var(--text-muted)]">Cocok untuk:</p>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    <li>• Motivasi belajar menurun, stres, cemas, atau kelelahan mental</li>
                    <li>• Dinamika pertemanan maupun persoalan keluarga</li>
                    <li>• Konsultasi peminatan, jurusan, dan rencana studi lanjut</li>
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('curhat-bk')}
                className="w-full min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Buka Ruang Curhat BK</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </article>
          </div>
        </div>
      </section>

      {/* 8. CARA KERJA (Ivory) */}
      <section id="cara-kerja" className="bg-[var(--bg-canvas)] section-pad scroll-mt-20">
        <div className="site-container space-y-10 maung-reveal">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <p className="eyebrow-label text-[var(--brand-ink)]">Cara Kerja</p>
              <h2 className="type-h2 font-semibold text-[var(--text-primary)]">
                Empat langkah dari cerita hingga pendampingan
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                Proses pelaporan dirancang runtut agar kamu selalu tahu apa yang terjadi setelah
                mengirim cerita.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alur-lapor')}
              className="self-start md:self-auto min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] hover:bg-[var(--bg-surface)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <span>Setelah Aku Lapor?</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                num: '01',
                title: 'Tulis laporan',
                desc: 'Pilih kategori, jelaskan ciri atau pihak terlapor, kronologi, serta saksi bila ada tanpa mencantumkan namamu.',
              },
              {
                num: '02',
                title: 'Dapat Kode Tiket',
                desc: 'Simpan Kode Tiket acak dan PIN 6 angka buatanmu sendiri karena sistem tidak menyimpan kontak pemulihan.',
              },
              {
                num: '03',
                title: 'Ditinjau Operator dan BK',
                desc: 'Operator menyaring laporan awal dengan cermat sebelum diteruskan ke Guru BK untuk verifikasi yang adil.',
              },
              {
                num: '04',
                title: 'Pantau dan chat anonim',
                desc: 'Gunakan Kode Tiket dan PIN di halaman Cek Laporan untuk melihat progres dan berbalas pesan dengan Guru BK.',
              },
            ].map((step) => (
              <article key={step.num} className="maung-card p-6 space-y-3">
                <span className="font-display text-3xl font-semibold tabular-nums text-[var(--brand-primary)] block">
                  {step.num}
                </span>
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {step.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{step.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 9. JAMINAN PRIVASI (SECTION GELAP INK UNTUK KONTRAS) */}
      <section className="relative overflow-hidden bg-[#1C1B19] text-[#FAF7F0] section-pad border-y border-[#3a3630]">
        <LorengBackdrop variant="hero" className="text-[#FAF7F0] opacity-[0.05]" />

        <div className="relative site-container space-y-10 maung-reveal">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <p className="eyebrow-label text-[#E6B566]">Jaminan Privasi</p>
              <h2 className="type-h2 font-semibold text-[#FAF7F0]">
                Perlindungan data yang jujur dan terukur
              </h2>
              <p className="text-base text-[#D4CDC0] leading-relaxed">
                Kami menuliskan dengan terbuka apa yang sistem simpan, apa yang dibuang otomatis,
                serta batasan kerahasiaannya.
              </p>
            </div>

            <div className="inline-flex items-center gap-3.5 rounded-[16px] border border-[#3a3630] bg-[#252320] px-4 py-3 shrink-0 self-start">
              <MaungGuardianMark className="w-11 h-9 text-[#FAF7F0]" />
              <div>
                <p className="font-display text-sm font-semibold text-[#FAF7F0]">
                  Rahasiamu kami jaga.
                </p>
                <p className="text-xs text-[#D4CDC0]">Prinsip data minimum UU PDP</p>
              </div>
            </div>
          </div>

          {/* Grid 2x3 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                Icon: EyeOff,
                title: 'Tidak meminta nama',
                desc: 'Jalur Lapor Anonim tidak memiliki kolom nama, NIS, maupun kewajiban login.',
              },
              {
                Icon: ServerOff,
                title: 'Tidak menyimpan IP',
                desc: 'Alamat IP dan informasi peramban pelapor anonim tidak direkam ke basis data laporan.',
              },
              {
                Icon: FileCheck2,
                title: 'Bukti dibersihkan metadata',
                desc: 'Foto lampiran dibersihkan dari metadata EXIF dan lokasi GPS sebelum disimpan.',
              },
              {
                Icon: Lock,
                title: 'Akses dibatasi per peran',
                desc: 'Operator tidak melihat catatan privat BK; Kepala Sekolah hanya melihat statistik agregat.',
              },
              {
                Icon: Scale,
                title: 'Terlapor dilindungi sampai verifikasi',
                desc: 'Satu laporan tidak otomatis menghukum siapa pun sebelum verifikasi cermat dilakukan.',
              },
              {
                Icon: ShieldCheck,
                title: 'Batas kerahasiaan dijelaskan jujur',
                desc: 'Pada Curhat BK, kerahasiaan dijaga kecuali ada risiko bahaya diri atau orang lain.',
              },
            ].map(({ Icon, title, desc }) => (
              <article
                key={title}
                className="rounded-[20px] border border-[#3a3630] bg-[#252320] p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-[12px] border border-[#3a3630] bg-[#1C1B19] text-[#E6B566] flex items-center justify-center">
                  <Icon className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#FAF7F0]">{title}</h3>
                <p className="text-sm text-[#D4CDC0] leading-relaxed">{desc}</p>
              </article>
            ))}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => onNavigate('privasi')}
              className="min-h-[48px] px-6 rounded-[12px] bg-[#E6B566] hover:bg-[#d8a350] text-[#1C1B19] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>Baca Penjelasan Privasi Lengkap</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </section>

      {/* 10. NILAI SEKOLAH MAUNG (Sand) */}
      <section className="bg-[var(--bg-surface)] section-pad border-b border-[var(--border-subtle)]">
        <div className="site-container space-y-10 maung-reveal">
          <div className="max-w-2xl space-y-2.5">
            <p className="eyebrow-label text-[var(--brand-ink)]">Nilai Sekolah Maung</p>
            <h2 className="type-h2 font-semibold text-[var(--text-primary)]">
              Silih asih, silih asah, silih asuh
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Tiga nilai kearifan Sunda yang menjadi pedoman Guru BK saat mendampingi setiap siswa.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                Icon: HeartHandshake,
                title: 'Silih asih',
                desc: 'Guru BK mendengarkan ceritamu dengan kasih sayang dan empati tulus tanpa menghakimi keadaanmu.',
              },
              {
                Icon: BookOpen,
                title: 'Silih asah',
                desc: 'Pendampingan mengajakmu mengenali kekuatan diri serta mencari sudut pandang yang sehat bersama BK.',
              },
              {
                Icon: Users,
                title: 'Silih asuh',
                desc: 'Sekolah menjaga keselamatan pelapor dan membimbing semua pihak menuju lingkungan belajar yang aman.',
              },
            ].map(({ Icon, title, desc }) => (
              <article key={title} className="maung-card-elevated p-7 space-y-3">
                <div className="w-11 h-11 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--brand-primary)] flex items-center justify-center">
                  <Icon className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  {title}
                </h3>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                  {desc}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 11. KENALI DAN BANTU (Ivory) */}
      <section className="bg-[var(--bg-canvas)] section-pad">
        <div className="site-container space-y-10 maung-reveal">
          <div className="max-w-2xl space-y-2.5">
            <p className="eyebrow-label text-[var(--brand-ink)]">Kenali dan Bantu</p>
            <h2 className="type-h2 font-semibold text-[var(--text-primary)]">
              Bekal singkat agar kita bisa saling menjaga
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Mengenali situasi sejak dini membantu dirimu dan teman-teman sekitar mendapatkan
              dukungan yang tepat.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Apa itu perundungan?',
                desc: 'Bukan sekadar bercanda berlebihan: perundungan ditandai niat menyakiti yang berulang serta ketimpangan kuasa secara fisik, verbal, sosial, atau siber.',
              },
              {
                title: 'Jadi saksi yang aman',
                desc: 'Utamakan keselamatan, jangan memprovokasi atau ikut merekam, catat fakta penting, lalu laporkan dengan aman melalui Jalur Anonim.',
              },
              {
                title: 'Cara mendukung teman',
                desc: 'Dengarkan ceritanya tanpa menyalahkan, jaga kerahasiaan, dan tawarkan menemani bila ia ingin menghubungi Guru BK.',
              },
            ].map((card) => (
              <article
                key={card.title}
                className="maung-card maung-card-hover p-7 flex flex-col justify-between gap-6"
              >
                <div className="space-y-2.5">
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {card.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('faq-edukasi')}
                  className="self-start min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-ink)] hover:underline cursor-pointer"
                >
                  <span>Baca selengkapnya</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 12. FAQ (Sand) */}
      <section id="faq" className="bg-[var(--bg-surface)] section-pad border-y border-[var(--border-subtle)] scroll-mt-20">
        <div className="site-container space-y-8 maung-reveal">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <p className="eyebrow-label text-[var(--brand-ink)]">FAQ</p>
              <h2 className="type-h2 font-semibold text-[var(--text-primary)]">
                Pertanyaan yang sering ditanyakan
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                Jawaban singkat seputar kerahasiaan, Kode Tiket, serta cara kerja tim Bimbingan
                Konseling.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('faq-edukasi')}
              className="self-start md:self-auto min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-muted)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <span>Lihat Semua Edukasi</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="space-y-3 max-w-4xl">
            {LANDING_FAQS.map((item, idx) => {
              const expanded = openFaq === idx;
              return (
                <div key={item.q} className="maung-card-elevated overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(expanded ? null : idx)}
                    aria-expanded={expanded}
                    className="w-full min-h-[56px] px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[var(--bg-surface)]/70 transition-colors cursor-pointer"
                  >
                    <span className="font-display font-semibold text-sm sm:text-base text-[var(--text-primary)]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {expanded && (
                    <div className="px-5 sm:px-6 pb-5 pt-2 text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 13. KRITIK & SARAN + PRATINJAU 3 ITEM ROADMAP PUBLIK (Ivory) */}
      <section id="kritik-saran" className="bg-[var(--bg-canvas)] section-pad scroll-mt-20">
        <div className="site-container space-y-8 maung-reveal">
          <div className="maung-card p-6 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-[var(--brand-ink)]">
                <Sparkles className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.6} />
                <span className="eyebrow-label">Kritik & Saran</span>
              </div>
              <h2 className="type-h2 text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
                Ikut bantu menjadikan Unsend lebih nyaman
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                Kirim kritik, saran, atau ide perbaikan tanpa perlu masuk akun, dan dukung usulan
                yang sedang disiapkan sekolah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kritik-saran')}
              className="min-h-[48px] px-6 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <span>Buka Kritik & Saran</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Rocket className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.6} />
                <span>Pratinjau Roadmap Publik</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('kritik-saran')}
                className="text-xs sm:text-sm font-semibold text-[var(--brand-ink)] hover:underline cursor-pointer min-h-[36px]"
              >
                Lihat seluruh roadmap & vote →
              </button>
            </div>

            {loadingRoadmap ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
              </div>
            ) : roadmapItems.length === 0 ? (
              <EmptyState
                title="Roadmap publik sedang disiapkan"
                message="Jadilah siswa pertama yang mengusulkan ide atau masukan untuk pengembangan layanan BK sekolah."
                actionLabel="Kirim Ide Pertama"
                onAction={() => onNavigate('kritik-saran')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {roadmapItems.map((item) => (
                  <article
                    key={item.id}
                    className="maung-card maung-card-hover p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge
                          label={FEEDBACK_STATUS_LABELS[item.status]}
                          tone={item.status === 'selesai' ? 'sage' : 'amber'}
                        />
                        <span className="text-[11px] font-medium text-[var(--text-muted)]">
                          {FEEDBACK_CATEGORY_LABELS[item.category]}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-primary)] leading-relaxed line-clamp-3">
                        {item.message}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Oleh {item.authorName}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] font-mono-tabular">
                        <ThumbsUp className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                        <span>{item.voteCount || 0}</span>
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 14. KONTAK DAN LOKASI (Sand) */}
      <section id="kontak" className="bg-[var(--bg-surface)] section-pad border-t border-[var(--border-subtle)] scroll-mt-20">
        <div className="site-container space-y-10 maung-reveal">
          <div className="max-w-2xl space-y-2.5">
            <p className="eyebrow-label text-[var(--brand-ink)]">Kontak dan Lokasi</p>
            <h2 className="type-h2 font-semibold text-[var(--text-primary)]">
              Ruang Bimbingan Konseling SMA Negeri 1 Tasikmalaya
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Selain berkirim pesan lewat portal ini, kamu dapat menghubungi Guru BK pada jam
              layanan sekolah atau datang langsung sesuai janji temu.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 maung-card-elevated p-6 sm:p-8 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={1.5} />
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Jam Layanan BK</p>
                    <p className="text-[var(--text-secondary)] mt-0.5">
                      {schoolInfo?.bkHours || 'Senin – Jumat, 07.30 – 15.00 WIB'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={1.5} />
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Ruang BK</p>
                    <p className="text-[var(--text-secondary)] mt-0.5">
                      {schoolInfo?.bkRoom || 'Ruang Bimbingan Konseling · Gedung Utama Lantai 1'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row gap-3">
                {waHref ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" strokeWidth={1.6} />
                    <span>WhatsApp BK (Placeholder)</span>
                  </a>
                ) : null}
                <a
                  href={`mailto:${bkEmail}`}
                  className="flex-1 min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.6} />
                  <span className="truncate">{bkEmail}</span>
                </a>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Kontak WhatsApp dan email di atas menggunakan placeholder awal yang dapat diperbarui
                Admin sekolah melalui Pengaturan Dashboard.
              </p>
            </div>

            <div className="lg:col-span-5 maung-card-elevated p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <p className="eyebrow-label text-[var(--text-muted)]">Alamat Sekolah</p>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  SMA Negeri 1 Tasikmalaya
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {schoolAddress}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href={mapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] hover:bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.6} />
                  <span>Lihat Lokasi di Peta</span>
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('kontak')}
                  className="min-h-[48px] px-4 rounded-[12px] text-sm font-semibold text-[var(--brand-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Halaman Kontak →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
