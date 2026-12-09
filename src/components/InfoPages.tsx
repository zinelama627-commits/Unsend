import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Clock,
  EyeOff,
  HeartHandshake,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { AppRoute, PublicSchoolInfo } from '../types.ts';
import { MaungBrandMark, MaungGuardianMark } from './MaungMotifs.tsx';
import { MaungProgramLogo, SchoolIdentityLockup } from './SchoolLogo.tsx';
import { PageHeader } from './UiPrimitives.tsx';

interface InfoPageProps {
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

interface ContactPageProps extends InfoPageProps {
  schoolInfo: PublicSchoolInfo | null;
}

export const AboutPage: React.FC<InfoPageProps> = ({ onNavigate }) => {
  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="Tentang Unsend"
        title="Sekolah Maung · Ruang Aman Bimbingan Konseling"
        description="Portal resmi Bimbingan Konseling SMA Negeri 1 Tasikmalaya yang memadukan keterbukaan, kerahasiaan, dan pendampingan manusiawi."
        breadcrumbs={[{ label: 'Tentang Unsend' }]}
        onNavigate={onNavigate}
        rightSlot={
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
            <SchoolIdentityLockup size="login" showWordmark />
          </div>
        }
      />

      <div className="site-container py-10 sm:py-14 space-y-10">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 maung-card p-6 sm:p-9 space-y-4">
            <p className="eyebrow-label text-[var(--brand-ink)]">Konsep Sekolah Maung</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] headline-balance">
              Manusia unggul tidak harus selalu kuat sendirian
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              SMA Negeri 1 Tasikmalaya merupakan bagian dari program Sekolah Maung (Manusia Unggul)
              Provinsi Jawa Barat. Kami memaknai keunggulan siswa tidak hanya dari prestasi nilai,
              melainkan juga kesehatan jiwa dan keberanian berbicara ketika menghadapi masalah.
            </p>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Dalam tema <strong>Maung Pelindung</strong>, harimau Sunda dimaknai sebagai penjaga
              yang tenang, kuat melindungi rahasia siswa, tidak galak, dan mengutamakan pemulihan
              lingkungan belajar.
            </p>
          </div>

          <div className="lg:col-span-5 maung-card-elevated p-6 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <MaungBrandMark className="w-8 h-6 text-[var(--text-primary)]" />
                <MaungProgramLogo size="sm" />
              </div>
              <p className="font-display text-2xl font-semibold text-[var(--text-primary)] headline-balance">
                “Unggul itu juga soal berani bercerita.”
              </p>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Meminta bantuan bukan tanda kelemahan, melainkan langkah sadar menjaga diri sendiri
                dan teman di sekitar kita.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('lapor')}
                className="min-h-[44px] px-4 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer"
              >
                Lapor Anonim
              </button>
              <button
                type="button"
                onClick={() => onNavigate('curhat-bk')}
                className="min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Curhat ke BK
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              Icon: HeartHandshake,
              title: 'Silih asih',
              desc: 'Setiap cerita didengarkan dengan kasih sayang dan empati tanpa menghakimi.',
            },
            {
              Icon: BookOpen,
              title: 'Silih asah',
              desc: 'Siswa diajak memahami masalah dengan jernih dan menemukan langkah pemulihan bersama Guru BK.',
            },
            {
              Icon: Users,
              title: 'Silih asuh',
              desc: 'Sekolah menjaga pelapor maupun saksi serta membina suasana sekolah yang aman bagi semua.',
            },
          ].map(({ Icon, title, desc }) => (
            <article key={title} className="maung-card p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--brand-primary)] flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {title}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{desc}</p>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
};

export const EmergencyHelpPage: React.FC<ContactPageProps> = ({ schoolInfo, onNavigate }) => {
  const emergencyList = schoolInfo?.emergencyContacts || [];

  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="Bantuan Segera"
        title="Butuh Bantuan Segera?"
        description="Panduan kontak dukungan apabila kamu atau temanmu sedang berada dalam ancaman langsung atau situasi mendesak."
        breadcrumbs={[{ label: 'Bantuan Segera' }]}
        onNavigate={onNavigate}
      />

      <div className="site-container py-10 sm:py-14 max-w-4xl space-y-8">
        <div className="rounded-[20px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-6 sm:p-8 space-y-3">
          <div className="flex items-center gap-2.5 text-[var(--danger-text)]">
            <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={1.75} />
            <h2 className="font-display text-xl font-semibold">
              Jika ada bahaya fisik saat ini juga
            </h2>
          </div>
          <p className="text-sm sm:text-base text-[var(--text-primary)] leading-relaxed">
            Menjauhlah ke tempat yang terang dan ramai, lalu segera hubungi guru piket, Guru BK,
            orang tua/wali, atau orang dewasa yang kamu percaya di dekatmu.
          </p>
        </div>

        <section className="maung-card p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-[var(--brand-ink)]">
            <PhoneCall className="w-5 h-5 text-[var(--brand-primary)]" strokeWidth={1.6} />
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Daftar Kontak Dukungan & Darurat Sekolah
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {emergencyList.map((item, idx) => (
              <div
                key={`${item.label}-${idx}`}
                className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 flex flex-col justify-between gap-1.5"
              >
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {item.label}
                </span>
                <span className="font-mono-tabular text-base font-bold text-[var(--brand-ink)]">
                  {item.number}
                </span>
              </div>
            ))}
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Catatan: Daftar nomor darurat di atas dikelola melalui Pengaturan Admin sekolah dan
            bersifat informasi kontak (tidak menggantikan layanan medis darurat resmi 112/119).
          </p>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('lapor')}
            className="min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Kirim Laporan Prioritas Darurat</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('kontak')}
            className="min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            Lihat Kontak & Ruang BK
          </button>
        </div>
      </div>
    </div>
  );
};

export const PrivacySecurityPage: React.FC<InfoPageProps> = ({ onNavigate }) => {
  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="Privasi & Keamanan Data"
        title="Bagaimana Unsend menjaga ceritamu"
        description="Kepercayaanmu berawal dari kejujuran kami soal data apa yang disimpan, siapa yang bisa membukanya, dan apa saja batasannya."
        breadcrumbs={[{ label: 'Privasi & Keamanan' }]}
        onNavigate={onNavigate}
        rightSlot={
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-4 flex items-center gap-3.5">
            <MaungGuardianMark className="w-12 h-10 text-[var(--text-primary)] shrink-0" />
            <div>
              <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Rahasiamu kami jaga.
              </p>
              <p className="text-xs text-[var(--text-muted)]">Prinsip data minimum UU PDP</p>
            </div>
          </div>
        }
      />

      <div className="site-container py-10 sm:py-14 max-w-5xl space-y-8">
        {/* Honest Limitation Banner */}
        <section className="maung-card p-6 sm:p-7 space-y-2 bg-[var(--brand-soft)] maung-fade-up">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--brand-ink)]">
            <EyeOff className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Keterbukaan Penting tentang Anonimitas</span>
          </div>
          <p className="text-sm sm:text-base text-[var(--text-primary)] leading-relaxed font-semibold">
            Isi ceritamu bisa memberi petunjuk tentang siapa kamu, jadi tulis seperlunya.
          </p>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            Kami tidak pernah menjanjikan klaim berlebihan seperti “100% tidak bisa dilacak”. Jika
            kamu menceritakan kejadian sangat spesifik yang hanya dialami satu orang, pembaca yang
            mengenal situasi di sekolah mungkin bisa menebak konteksnya. Ceritakan fakta penting
            secara jelas tanpa detail pribadi yang tidak diperlukan.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="maung-card p-6 sm:p-7 space-y-3">
            <div className="flex items-center gap-2 text-[var(--sage-text)] font-semibold text-sm">
              <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Yang Kami Simpan</span>
            </div>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              <li>• Jenis masalah, data terlapor, tanggal/lokasi kejadian, kronologi, dan data saksi.</li>
              <li>• File bukti (gambar/PDF) setelah seluruh metadata EXIF dan lokasi GPS dihapus otomatis.</li>
              <li>• Kode Tiket acak dan PIN dalam bentuk hash kriptografis (tidak tersimpan sebagai teks asli).</li>
              <li>• Kontak sukarela atau catatan konseling hanya disimpan dalam kolom terenkripsi.</li>
              <li>• Pada Jalur B (Curhat ke BK): NIS, nama, kelas, cerita curhat, dan jadwal konseling agar Guru BK dapat mendampingi dengan tepat.</li>
            </ul>
          </section>

          <section className="maung-card p-6 sm:p-7 space-y-3">
            <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
              <Lock className="w-4 h-4 shrink-0 text-[var(--brand-primary)]" strokeWidth={1.75} />
              <span>Yang Tidak Disimpan di Jalur Anonim</span>
            </div>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              <li>• Tidak meminta nama, NIS, nomor HP, atau email pelapor saat mengirim laporan.</li>
              <li>• Tidak ada kolom identitas akun pada tabel laporan anonim.</li>
              <li>• Tidak menyimpan alamat IP, User-Agent perangkat, atau sidik jari peramban pada jalur anonim.</li>
              <li>• Tidak memakai pelacak iklan atau analitik pihak ketiga di halaman pelaporan anonim.</li>
            </ul>
          </section>
        </div>

        <section className="maung-card p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Users className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.75} />
            <span>Siapa yang Bisa Melihat Laporan dan Batasannya</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[var(--text-secondary)]">
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Operator Sekolah (Perantara)</p>
              <p className="leading-relaxed">
                Menyaring laporan masuk, meminta klarifikasi, dan meneruskan ke Guru BK. Operator
                tidak bisa melihat catatan konseling privat ataupun isi curhat Jalur B.
              </p>
            </div>
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Guru BK</p>
              <p className="leading-relaxed">
                Menangani laporan yang ditugaskan, berkomunikasi lewat chat, dan mencatat hasil
                pendampingan. Untuk Jalur B, rahasia dijaga kecuali ada risiko bahaya diri/orang lain.
              </p>
            </div>
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Admin / Wakasek Kesiswaan</p>
              <p className="leading-relaxed">
                Mengelola peran akun, template respons, dan pengaturan sekolah sesuai hak akses sistem.
              </p>
            </div>
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Kepala Sekolah</p>
              <p className="leading-relaxed">
                Hanya melihat angka ringkasan dan tren kategori tanpa isi laporan maupun nama siswa.
              </p>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('alur-lapor')}
            className="min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <span>Lihat Alur Penanganan Laporan</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('lapor')}
            className="min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm font-semibold cursor-pointer"
          >
            Buat Laporan Anonim
          </button>
        </div>
      </div>
    </div>
  );
};

const TIMELINE_STEPS = [
  {
    step: '1',
    title: 'Diterima',
    sla: 'Otomatis saat dikirim',
    desc: 'Laporanmu masuk ke sistem dengan Kode Tiket acak dan PIN 6 angka milikmu sendiri. Data tidak langsung dilihat umum dan belum memicu tindakan apa pun ke terlapor.',
  },
  {
    step: '2',
    title: 'Ditinjau Operator',
    sla: 'Darurat segera · Biasa maks 2 hari kerja',
    desc: 'Operator terlatih memeriksa kelengkapan awal, menandai bila mendesak/darurat, menyaring laporan iseng, dan dapat bertanya singkat lewat chat anonim bila perlu kejelasan.',
  },
  {
    step: '3',
    title: 'Diteruskan ke Guru BK',
    sla: 'Setelah penyaringan awal',
    desc: 'Operator meneruskan laporan ke Guru BK dengan ringkasan yang jelas. Mulai tahap ini, Guru BK menangani pendampingan kasusnya.',
  },
  {
    step: '4',
    title: 'Verifikasi Hati-hati',
    sla: 'Prinsip adil & tidak gegabah',
    desc: 'Pihak terlapor tidak pernah langsung diberi sanksi atau disebut bersalah hanya dari satu laporan. Guru BK memverifikasi informasi melalui saksi, bukti, dan observasi aman.',
  },
  {
    step: '5',
    title: 'Ditangani (Mendidik & Memulihkan)',
    sla: 'Kolaboratif & terlindungi',
    desc: 'Penanganan berfokus pada keselamatan pelapor/korban serta pemulihan situasi sekolah melalui konseling dan tata tertib yang mendidik.',
  },
  {
    step: '6',
    title: 'Selesai · Dirujuk · atau Ditutup',
    sla: 'Tercatat di linimasa tiketmu',
    desc: 'Jika tuntas di sekolah, status menjadi Selesai. Bila perlu kolaborasi (Wali Kelas, Orang Tua/Wali, Wakasek Kesiswaan, Dinas/Pokja, Layanan Kesehatan, atau Kepolisian untuk pelanggaran hukum), kasus berstatus Dirujuk disertai alasannya.',
  },
];

export const ReportTimelinePage: React.FC<InfoPageProps> = ({ onNavigate }) => {
  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="Transparansi Proses"
        title="Apa yang terjadi setelah aku lapor?"
        description="Kamu berhak tahu perjalanan laporanmu dari awal sampai selesai, dan setiap tahap dapat dipantau lewat Kode Tiket dan PIN."
        breadcrumbs={[{ label: 'Setelah Aku Lapor' }]}
        onNavigate={onNavigate}
      />

      <div className="site-container py-10 sm:py-14 max-w-4xl space-y-6">
        <div className="space-y-4">
          {TIMELINE_STEPS.map((item) => (
            <article
              key={item.step}
              className="maung-card p-5 sm:p-6 flex items-start gap-4 sm:gap-5 maung-fade-up"
            >
              <div className="w-10 h-10 rounded-[12px] bg-[var(--brand-soft)] border border-[var(--border-subtle)] text-[var(--brand-ink)] font-display font-semibold text-base flex items-center justify-center shrink-0">
                {item.step}
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </h2>
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {item.sla}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </article>
          ))}
        </div>

        <div className="maung-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-display font-semibold text-base text-[var(--text-primary)]">
              Siap bercerita atau sudah punya Kode Tiket?
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              Kamu tetap memegang kendali penuh atas komunikasi di dalam ruang laporanmu.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('cek-laporan')}
              className="min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Cek Laporan
            </button>
            <button
              type="button"
              onClick={() => onNavigate('lapor')}
              className="min-h-[44px] px-4 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer"
            >
              Lapor Anonim
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const EDU_ARTICLES = [
  {
    title: 'Apa itu perundungan?',
    summary:
      'Perundungan (bullying) bukan sekadar bercanda yang keterlaluan. Ia ditandai oleh tindakan menyakiti yang disengaja, sering berulang, dan ada ketimpangan kuasa.',
    points: [
      'Fisik: memukul, mendorong, merusak atau mengambil barang milik teman.',
      'Verbal: menghina, menjuluki nama buruk, mengancam, atau mempermalukan.',
      'Sosial: sengaja mengucilkan, menyebar gosip agar seseorang dijauhi.',
      'Siber: meneror, menyebar aib, atau mengolok lewat chat dan media sosial.',
    ],
  },
  {
    title: 'Cara menjadi saksi yang aman',
    summary:
      'Kamu tidak harus melawan pelaku sendirian untuk bisa menolong. Keselamatanmu juga sama pentingnya.',
    points: [
      'Prioritaskan aman dulu: jangan memprovokasi atau ikut merekam untuk disebarkan.',
      'Catat hal faktual seingatmu: kapan kejadian, di mana lokasinya, siapa saja yang ada.',
      'Setelah situasi aman, dekati teman yang menjadi korban dan tanyakan kabarnya.',
      'Kirim laporan melalui Lapor Anonim dengan mencantumkan dirimu atau saksi lain yang tahu.',
    ],
  },
  {
    title: 'Kapan perlu minta bantuan',
    summary:
      'Masalah tidak harus menunggu sampai berat sekali baru diceritakan ke Guru BK.',
    points: [
      'Saat kamu merasa takut berangkat sekolah atau cemas berkepanjangan.',
      'Ketika tekanan membuat sulit tidur, sulit fokus belajar, atau menarik diri dari sekitar.',
      'Jika kamu atau temanmu menghadapi ancaman, pemalakan, pelecehan, atau dorongan menyakiti diri.',
      'Saat kamu hanya butuh tempat netral untuk menata pikiran sebelum mengambil keputusan.',
    ],
  },
  {
    title: 'Cara mendukung teman',
    summary:
      'Sikap tenang dan tidak menghakimi darimu bisa membuat teman merasa tidak sendirian.',
    points: [
      'Dengarkan ceritanya sampai selesai tanpa langsung menyalahkan atau meremehkan perasaannya.',
      'Jaga kerahasiaan ceritanya; jangan menyebarkannya ke grup kelas.',
      'Tawarkan menemani jika ia ingin menghubungi BK lewat Unsend atau datang ke ruang BK.',
      'Bila ia dalam kondisi bahaya mendesak, segera hubungi Guru BK atau orang dewasa tepercaya.',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Apakah Guru BK atau terlapor bisa tahu siapa saya di Jalur Lapor Anonim?',
    a: 'Tidak dari sistem. Jalur Lapor Anonim tidak meminta nama, akun, dan tidak menyimpan alamat IP atau informasi perangkatmu. Kamu hanya dikenal lewat Kode Tiket acak. Namun ingat, isi ceritamu bisa memberi petunjuk tentang siapa kamu, jadi tulis seperlunya.',
  },
  {
    q: 'Bagaimana kalau saya lupa Kode Tiket atau PIN 6 angka?',
    a: 'Karena kami memang tidak menyimpan identitas atau kontakmu pada laporan anonim, sistem tidak memiliki cara untuk memulihkan Kode Tiket atau PIN yang hilang. Pastikan kamu menyalin atau mengunduh gambar kode segera setelah laporan terkirim.',
  },
  {
    q: 'Saya tidak punya saksi yang berani disebut. Apakah laporan saya ditolak?',
    a: 'Tidak. Kamu bisa memilih “Aku belum punya saksi” pada langkah keempat. Laporan tetap kami terima dan diberi penanda “Butuh penelusuran tambahan” agar tim BK tetap bisa menindaklanjuti dengan hati-hati.',
  },
  {
    q: 'Apakah terlapor langsung dihukum begitu saya mengirim laporan?',
    a: 'Tidak. Sekolah tidak menjatuhkan sanksi otomatis atau menyebut siapa pun bersalah hanya berdasarkan satu laporan. Semua laporan melewati penyaringan Operator dan verifikasi Guru BK dengan pendekatan mendidik dan memulihkan.',
  },
  {
    q: 'Apa bedanya Lapor Anonim dan Curhat ke BK?',
    a: 'Lapor Anonim (Jalur A) ditujukan untuk kejadian yang melibatkan pihak lain seperti perundungan, pemalakan, atau ancaman tanpa perlu identitas pelapor. Curhat ke BK (Jalur B) memakai akun siswa terverifikasi karena ditujukan untuk pendampingan pribadi seperti stres, motivasi belajar, keluarga, atau rencana kuliah.',
  },
  {
    q: 'Apakah foto bukti yang diunggah aman dan bebas data lokasi HP?',
    a: 'Ya. Setiap gambar bukti (JPG/PNG/WebP) otomatis dibersihkan metadata EXIF dan koordinat GPS-nya sebelum disimpan di server, dan tautannya dilindungi token akses terbatas.',
  },
  {
    q: 'Berapa lama target tanggapan Operator dan Guru BK?',
    a: 'Laporan bertanda Darurat mendapat prioritas segera, sedangkan laporan reguler dan permintaan curhat ditargetkan mendapat tanggapan awal maksimal 2 hari kerja.',
  },
];

export const FaqEducationPage: React.FC<InfoPageProps> = ({ onNavigate }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="FAQ & Edukasi Siswa"
        title="Mengenali masalah & cara saling menjaga"
        description="Bacaan singkat untuk membantumu memahami batasan aman di sekolah dan pertanyaan yang sering ditanyakan tentang Unsend."
        breadcrumbs={[{ label: 'FAQ & Edukasi' }]}
        onNavigate={onNavigate}
      />

      <div className="site-container py-10 sm:py-14 max-w-5xl space-y-12">
        {/* Education Articles */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <BookOpen className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.75} />
            <span>Artikel Edukasi Singkat</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {EDU_ARTICLES.map((art) => (
              <article key={art.title} className="maung-card p-6 space-y-3">
                <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  {art.title}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {art.summary}
                </p>
                <ul className="space-y-1.5 text-sm text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                  {art.points.map((pt) => (
                    <li key={pt}>• {pt}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ Accordion */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <HelpCircle className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.75} />
            <span>Pertanyaan yang Sering Diajukan</span>
          </div>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const expanded = openFaq === idx;
              return (
                <div key={item.q} className="maung-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(expanded ? null : idx)}
                    aria-expanded={expanded}
                    className="w-full min-h-[52px] px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[var(--bg-muted)]/60 transition-colors cursor-pointer"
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
                    <div className="px-5 pb-5 pt-2 text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('lapor')}
            className="min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer"
          >
            Lapor Anonim
          </button>
          <button
            type="button"
            onClick={() => onNavigate('curhat-bk')}
            className="min-h-[48px] px-5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            Curhat ke BK
          </button>
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC<ContactPageProps> = ({ schoolInfo, onNavigate }) => {
  const rawWa = (schoolInfo?.bkWhatsapp || '').replace(/[^\d]/g, '');
  const waHref = rawWa
    ? `https://wa.me/${rawWa}?text=${encodeURIComponent(
        'Halo Bapak/Ibu Guru BK SMAN 1 Tasikmalaya, saya ingin berkonsultasi melalui Unsend.'
      )}`
    : '';
  const isPlaceholderWa = !rawWa || rawWa === '6281200000000';
  const schoolAddress =
    schoolInfo?.schoolAddress ||
    'Jl. Rumah Sakit Umum No. 28, Empangsari, Kec. Tawang, Kota Tasikmalaya, Jawa Barat';
  const mapHref = `https://maps.google.com/?q=${encodeURIComponent(
    'SMA Negeri 1 Tasikmalaya Jl. Rumah Sakit Umum No. 28'
  )}`;

  return (
    <div className="pb-20 md:pb-16">
      <PageHeader
        eyebrow="Kontak & Lokasi Layanan"
        title={`Hubungi Ruang BK ${schoolInfo?.schoolName || 'SMA Negeri 1 Tasikmalaya'}`}
        description="Selain berkirim pesan lewat Unsend, kamu juga dapat menghubungi Guru BK pada jam layanan berikut atau datang ke ruang BK sesuai janji temu."
        breadcrumbs={[{ label: 'Kontak Ruang BK' }]}
        onNavigate={onNavigate}
      />

      <div className="site-container py-10 sm:py-14 max-w-5xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="maung-card p-6 sm:p-7 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Informasi Ruang BK
            </h2>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={1.6} />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Jam Layanan BK</p>
                  <p className="text-[var(--text-secondary)]">
                    {schoolInfo?.bkHours || 'Senin – Jumat, 07.30 – 15.00 WIB'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={1.6} />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Lokasi Ruang BK</p>
                  <p className="text-[var(--text-secondary)]">
                    {schoolInfo?.bkRoom || 'Ruang Bimbingan Konseling · Gedung Utama Lantai 1'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">{schoolAddress}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={1.6} />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Email Resmi BK</p>
                  <p className="text-[var(--text-secondary)] break-all">
                    {schoolInfo?.bkEmail || 'bk-placeholder@sman1tasikmalaya.sch.id'}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              {waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
                  <span>Hubungi BK via WhatsApp</span>
                </a>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  Nomor WhatsApp BK belum diatur oleh Admin sekolah.
                </p>
              )}

              <a
                href={mapHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-muted)] text-sm font-semibold text-[var(--text-primary)] flex items-center justify-center gap-2 transition-colors"
              >
                <MapPin className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={1.6} />
                <span>Lihat Lokasi di Google Maps</span>
              </a>

              {isPlaceholderWa && (
                <p className="text-xs text-[var(--text-muted)]">
                  Catatan: Nomor WhatsApp & email di atas masih berupa placeholder dan dapat diganti
                  oleh Admin sekolah lewat menu Pengaturan.
                </p>
              )}
            </div>
          </section>

          <section className="maung-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2 text-[var(--danger-text)] font-semibold text-sm">
              <PhoneCall className="w-4 h-4" strokeWidth={1.75} />
              <span>Kontak Dukungan & Darurat</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Jika kamu atau temanmu sedang berada dalam ancaman langsung atau butuh pertolongan
              segera, hubungi kontak dukungan berikut atau datangi orang dewasa tepercaya terdekat.
            </p>

            <div className="space-y-2.5">
              {(schoolInfo?.emergencyContacts || []).map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 flex items-center justify-between gap-3"
                >
                  <span className="text-sm font-medium text-[var(--text-primary)]">{item.label}</span>
                  <span className="font-mono-tabular text-sm font-semibold text-[var(--brand-ink)]">
                    {item.number}
                  </span>
                </div>
              ))}
            </div>

            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Nomor layanan di atas merupakan placeholder awal yang dapat diperbarui langsung oleh
              Admin sekolah di Pengaturan Dashboard. Halaman ini tidak menggantikan layanan medis
              darurat resmi.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('curhat-bk')}
                className="w-full min-h-[44px] px-4 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-muted)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Atau Jadwalkan Sesi di Curhat ke BK
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
