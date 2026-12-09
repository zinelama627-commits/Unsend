export type UserRole = 'student' | 'operator' | 'bk' | 'admin' | 'principal';

export type ReportStatus =
  | 'diterima'
  | 'ditinjau_operator'
  | 'diteruskan_bk'
  | 'verifikasi'
  | 'ditangani'
  | 'selesai'
  | 'dirujuk'
  | 'ditutup';

export type ReportSeverity = 'rendah' | 'sedang' | 'tinggi' | 'darurat';

export interface AuthUser {
  id: string;
  identifier: string;
  fullName: string;
  className?: string;
  role: UserRole;
}

export interface WitnessItem {
  id?: string;
  name: string;
  className: string;
  contact?: string;
}

export interface AttachmentItem {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface ReportMessage {
  id: string;
  senderRole: 'reporter' | 'operator' | 'bk';
  senderLabel: string;
  body: string;
  createdAt: string;
}

export interface ReportEvent {
  id: string;
  eventType: string;
  actorRole: string;
  actorLabel: string;
  description: string;
  createdAt: string;
}

export interface ReporterCaseView {
  id: string;
  category: string;
  isEmergency: boolean;
  reportedName: string;
  reportedTraits: string;
  reportedClass: string;
  involvedCount: number;
  incidentDate: string;
  locationType: 'dalam_sekolah' | 'luar_sekolah' | 'online';
  locationDetail: string;
  isOngoing: boolean;
  chronology: string;
  status: ReportStatus;
  needsMoreInvestigation: boolean;
  closeReason: string;
  hasVoluntaryContact: boolean;
  hasIdentityDisclosed: boolean;
  createdAt: string;
  updatedAt: string;
  witnesses: WitnessItem[];
  attachments: AttachmentItem[];
  messages: ReportMessage[];
  events: ReportEvent[];
}

export interface StaffReportListItem {
  id: string;
  category: string;
  isEmergency: boolean;
  reportedName: string;
  reportedTraits: string;
  reportedClass: string;
  involvedCount: number;
  incidentDate: string;
  locationType: 'dalam_sekolah' | 'luar_sekolah' | 'online';
  locationDetail: string;
  isOngoing: boolean;
  chronologySnippet: string;
  severity: ReportSeverity;
  status: ReportStatus;
  needsMoreInvestigation: boolean;
  suspectedPrank: boolean;
  assignedBkId: string | null;
  assignedBkName: string | null;
  relatedReportsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffCaseDetail extends StaffReportListItem {
  chronology: string;
  prankReason: string;
  closeReason: string;
  hasVoluntaryContact: boolean;
  hasIdentityDisclosed: boolean;
  voluntaryContact: string;
  identityDisclosed: string;
  witnesses: WitnessItem[];
  attachments: AttachmentItem[];
  messages: ReportMessage[];
  events: ReportEvent[];
  counselingNotes: Array<{ id: string; body: string; createdAt: string }>;
  referrals: Array<{ id: string; targetParty: string; reason: string; createdAt: string }>;
}

export interface CounselingSlot {
  id: string;
  bkId: string;
  bkName: string;
  slotStart: string;
  slotEnd: string;
  mode: 'chat_daring' | 'tatap_muka';
  isBooked?: boolean;
  studentName?: string | null;
  studentClass?: string | null;
}

export interface CurhatMessage {
  id: string;
  senderRole: 'student' | 'bk';
  senderName: string;
  body: string;
  attachmentName: string | null;
  attachmentUrl: string | null;
  createdAt: string;
}

export interface CurhatRequest {
  id: string;
  topic: string;
  story: string;
  urgency: 'biasa' | 'segera' | 'mendesak';
  preference: 'chat_daring' | 'tatap_muka';
  status: 'menunggu' | 'terjadwal' | 'aktif' | 'selesai';
  assignedBkId: string | null;
  assignedBkName: string | null;
  serviceRating: number | null;
  serviceReview: string;
  createdAt: string;
  updatedAt: string;
  studentName?: string;
  studentClass?: string;
  appointment: {
    id: string;
    status: string;
    slotStart: string;
    slotEnd: string;
    mode: 'chat_daring' | 'tatap_muka';
    bkName: string;
  } | null;
  messages: CurhatMessage[];
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  linkType: string | null;
  linkId: string | null;
  isUrgent: boolean;
  isRead: boolean;
  createdAt: string;
}

export interface FeedbackItem {
  id: string;
  type: 'kritik' | 'saran' | 'bug' | 'ide_fitur';
  category: 'tampilan' | 'kemudahan' | 'keamanan' | 'fitur' | 'layanan_bk';
  message: string;
  rating: number;
  authorName: string;
  authorContact?: string;
  status: 'baru' | 'dibaca' | 'direncanakan' | 'dikerjakan' | 'selesai' | 'ditolak';
  publicReply: string;
  rejectReason: string;
  voteCount?: number;
  createdAt: string;
}

export interface StaffStatsSummary {
  totalReports: number;
  emergencyReports: number;
  archivedReports: number;
  completionRatePercent: number;
  avgResponseHours: number | null;
  byCategory: Array<{ category: string; count: number }>;
  byStatus: Array<{ status: string; count: number }>;
  byMonth: Array<{ month: string; count: number }>;
  curhatSummary: {
    total: number;
    completed: number;
    avgServiceRating: number | null;
    ratedCount: number;
  };
}

export interface PublicSchoolInfo {
  schoolName: string;
  schoolAddress: string;
  bkHours: string;
  bkRoom: string;
  bkWhatsapp: string;
  bkEmail: string;
  emergencyContacts: Array<{ label: string; number: string }>;
}

export type AppRoute =
  | 'home'
  | 'tentang'
  | 'lapor'
  | 'cek-laporan'
  | 'curhat-bk'
  | 'kritik-saran'
  | 'privasi'
  | 'alur-lapor'
  | 'faq-edukasi'
  | 'kontak'
  | 'darurat'
  | 'login'
  | 'dashboard';
