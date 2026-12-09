import type { ReportSeverity, ReportStatus, UserRole } from '../types.ts';

export function formatWibDateTime(isoString: string): string {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    const formatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${formatted} WIB`;
  } catch {
    return isoString;
  }
}

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateStr;
  }
}

export const STATUS_LABELS: Record<ReportStatus, string> = {
  diterima: 'Diterima',
  ditinjau_operator: 'Ditinjau Operator',
  diteruskan_bk: 'Diteruskan ke BK',
  verifikasi: 'Verifikasi BK',
  ditangani: 'Ditangani',
  selesai: 'Selesai',
  dirujuk: 'Dirujuk',
  ditutup: 'Ditutup',
};

export const SEVERITY_LABELS: Record<ReportSeverity, string> = {
  rendah: 'Rendah',
  sedang: 'Sedang',
  tinggi: 'Tinggi',
  darurat: 'Darurat',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Siswa Terdaftar',
  operator: 'Operator Sekolah',
  bk: 'Guru BK',
  admin: 'Admin / Wakasek',
  principal: 'Kepala Sekolah',
};

export const LOCATION_LABELS: Record<string, string> = {
  dalam_sekolah: 'Di dalam lingkungan sekolah',
  luar_sekolah: 'Di luar sekolah',
  online: 'Online / Media sosial / Chat',
};

export const FEEDBACK_TYPE_LABELS: Record<string, string> = {
  kritik: 'Kritik',
  saran: 'Saran',
  bug: 'Laporan Bug',
  ide_fitur: 'Ide Fitur',
};

export const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  tampilan: 'Tampilan',
  kemudahan: 'Kemudahan',
  keamanan: 'Keamanan',
  fitur: 'Fitur',
  layanan_bk: 'Layanan BK',
};

export const FEEDBACK_STATUS_LABELS: Record<string, string> = {
  baru: 'Baru',
  dibaca: 'Dibaca',
  direncanakan: 'Direncanakan',
  dikerjakan: 'Dikerjakan',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
};

export const CURHAT_STATUS_LABELS: Record<string, string> = {
  menunggu: 'Menunggu Guru BK',
  terjadwal: 'Terjadwal',
  aktif: 'Dalam Pendampingan',
  selesai: 'Selesai',
};

export function formatSlotRange(startIso: string, endIso: string): string {
  try {
    const s = new Date(startIso);
    const e = new Date(endIso);
    const datePart = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(s);
    const timeFmt = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${datePart}, ${timeFmt.format(s)}–${timeFmt.format(e)} WIB`;
  } catch {
    return `${startIso} - ${endIso}`;
  }
}

export function getSlaStatus(createdAtIso: string, isEmergency: boolean, status: ReportStatus): {
  label: string;
  overdue: boolean;
} {
  if (['selesai', 'dirujuk', 'ditutup'].includes(status)) {
    return { label: 'Selesai ditindaklanjuti', overdue: false };
  }
  const elapsedMs = Math.max(0, Date.now() - new Date(createdAtIso).getTime());
  const elapsedHours = Math.floor(elapsedMs / 3600_000);
  const elapsedMinutes = Math.floor((elapsedMs % 3600_000) / 60_000);

  if (isEmergency) {
    // Target respons darurat: segera (target 2 jam)
    const targetHours = 2;
    if (elapsedHours >= targetHours) {
      return {
        label: `Darurat · Lewat target (${elapsedHours}j ${elapsedMinutes}m)`,
        overdue: true,
      };
    }
    const remMins = targetHours * 60 - Math.floor(elapsedMs / 60_000);
    return {
      label: `Darurat · Segera (sisa ${Math.max(1, remMins)}m)`,
      overdue: false,
    };
  }

  // Biasa: dalam 2 hari kerja (48 jam)
  const targetHours = 48;
  if (elapsedHours >= targetHours) {
    return {
      label: `SLA terlewati (${elapsedHours}j berlalu)`,
      overdue: true,
    };
  }
  const remainingHours = targetHours - elapsedHours;
  return {
    label: `Target SLA: ${remainingHours}j tersisa (dari 2 hari)`,
    overdue: false,
  };
}

