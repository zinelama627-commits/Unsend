import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  Home,
  Inbox,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  MessageSquareHeart,
  Moon,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import type {
  AppNotification,
  AuthUser,
  CounselingSlot,
  CurhatRequest,
  FeedbackItem,
  ReportSeverity,
  ReportStatus,
  StaffCaseDetail,
  StaffReportListItem,
  StaffStatsSummary,
} from '../types.ts';
import {
  CURHAT_STATUS_LABELS,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_TYPE_LABELS,
  formatSlotRange,
  formatWibDateTime,
  getSlaStatus,
  LOCATION_LABELS,
  ROLE_LABELS,
  SEVERITY_LABELS,
  STATUS_LABELS,
} from '../utils/format.ts';
import { MaungEyesLoader } from './MaungMotifs.tsx';
import { SchoolIdentityLockup } from './SchoolLogo.tsx';
import {
  EmptyState,
  SkeletonCard,
  StatusBadge,
  getReportStatusTone,
  useToast,
} from './UiPrimitives.tsx';

interface StaffDashboardProps {
  token: string;
  user: AuthUser;
  sessionExpiresAt?: string | null;
  onRefreshSession?: () => void;
  onNavigateHome?: () => void;
  onLogout?: () => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
}

const REFERRAL_TARGETS = [
  'Wali Kelas',
  'Orang Tua / Wali',
  'Wakasek Kesiswaan',
  'Dinas Pendidikan / Pokja Daerah',
  'Layanan Kesehatan',
  'Kepolisian',
];

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  token,
  user,
  sessionExpiresAt,
  onRefreshSession,
  onNavigateHome,
  onLogout,
  isDark = false,
  onToggleTheme,
}) => {
  const { showToast } = useToast();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'inbox' | 'curhat' | 'stats' | 'students' | 'feedback' | 'settings' | 'audit'
  >(user.role === 'principal' ? 'stats' : 'inbox');

  // Session remaining countdown (mm:ss)
  const [sessionRemainingText, setSessionRemainingText] = useState('');

  // 2FA management
  const [show2faPanel, setShow2faPanel] = useState(false);
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [twoFaSetupData, setTwoFaSetupData] = useState<{
    secretBase32: string;
    otpauthUri: string;
    qrDataUrl: string;
  } | null>(null);
  const [twoFaVerifyCode, setTwoFaVerifyCode] = useState('');
  const [twoFaDisablePass, setTwoFaDisablePass] = useState('');
  const [twoFaMsg, setTwoFaMsg] = useState('');

  // Notifications & Email Outbox
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [emailOutbox, setEmailOutbox] = useState<
    Array<{ id: string; toEmail: string; subject: string; status: string; createdAt: string }>
  >([]);

  // Jalur A Inbox
  const [reports, setReports] = useState<StaffReportListItem[]>([]);
  const [statsSummary, setStatsSummary] = useState<StaffStatsSummary | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Jalur A Case
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [caseDetail, setCaseDetail] = useState<StaffCaseDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [confirmPdpDelete, setConfirmPdpDelete] = useState(false);

  // Staff lists & templates
  const [bkList, setBkList] = useState<Array<{ id: string; fullName: string }>>([]);
  const [templates, setTemplates] = useState<string[]>([]);

  // Case actions
  const [chatInput, setChatInput] = useState('');
  const [forwardBkId, setForwardBkId] = useState('');
  const [forwardSeverity, setForwardSeverity] = useState<ReportSeverity>('sedang');
  const [clarifyInput, setClarifyInput] = useState('');
  const [prankReason, setPrankReason] = useState('');
  const [nextStatus, setNextStatus] = useState<ReportStatus>('verifikasi');
  const [statusNote, setStatusNote] = useState('');
  const [referTarget, setReferTarget] = useState(REFERRAL_TARGETS[0]);
  const [referReason, setReferReason] = useState('');
  const [newCounselingNote, setNewCounselingNote] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Jalur B (BK) & Slots
  const [curhatRequests, setCurhatRequests] = useState<CurhatRequest[]>([]);
  const [selectedCurhatId, setSelectedCurhatId] = useState<string | null>(null);
  const [bkReplyBody, setBkReplyBody] = useState('');
  const [bkReplyFile, setBkReplyFile] = useState<File | null>(null);
  const [slots, setSlots] = useState<CounselingSlot[]>([]);
  const [newSlotDate, setNewSlotDate] = useState(
    new Date(Date.now() + 24 * 3600_000).toISOString().slice(0, 10)
  );
  const [newSlotStart, setNewSlotStart] = useState('10:00');
  const [newSlotEnd, setNewSlotEnd] = useState('10:45');
  const [newSlotMode, setNewSlotMode] = useState<'chat_daring' | 'tatap_muka'>('tatap_muka');

  // Student verification
  const [students, setStudents] = useState<
    Array<{ id: string; nis: string; fullName: string; className: string; verified: boolean; createdAt: string }>
  >([]);

  // Admin Feedback, Audit & Settings
  const [adminFeedback, setAdminFeedback] = useState<FeedbackItem[]>([]);
  const [feedbackTrends, setFeedbackTrends] = useState<{ total: number; avgRating: number } | null>(null);
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: string;
      actorRole: string;
      actorName: string;
      action: string;
      targetType: string;
      targetId: string;
      summary: string;
      createdAt: string;
    }>
  >([]);
  const [auditRoleFilter, setAuditRoleFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');

  const [settingsForm, setSettingsForm] = useState<{
    bkHours: string;
    bkRoom: string;
    bkWhatsapp: string;
    bkEmail: string;
    staffAlertEmail: string;
    emergencyContacts: Array<{ label: string; number: string }>;
    emergencyKeywordsText: string;
    replyTemplatesText: string;
    retentionArchiveDays: number;
    retentionDeleteDays: number;
    requireStaff2fa: boolean;
    retentionPreview?: { eligibleArchive: number; eligibleDelete: number };
  } | null>(null);
  const [settingsMsg, setSettingsMsg] = useState('');

  const fetchNotifications = useCallback(async () => {
    const res = await fetch('/api/notifications', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications || []);
    }
  }, [token]);

  const fetchStats = useCallback(async () => {
    const res = await fetch('/api/staff/stats', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = (await res.json()) as StaffStatsSummary;
      setStatsSummary(data);
    }
  }, [token]);

  const fetchAuditLogs = useCallback(async () => {
    const params = new URLSearchParams();
    if (auditRoleFilter !== 'all') params.set('actorRole', auditRoleFilter);
    if (auditActionFilter !== 'all') params.set('action', auditActionFilter);
    if (auditSearch.trim()) params.set('search', auditSearch.trim());
    const res = await fetch(`/api/staff/audit-logs?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setAuditLogs(data.logs || []);
    }
  }, [token, auditRoleFilter, auditActionFilter, auditSearch]);

  const fetchInbox = useCallback(async () => {
    if (user.role === 'principal') {
      setLoadingList(false);
      return;
    }
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (severityFilter !== 'all') params.set('severity', severityFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());

      const res = await fetch(`/api/staff/reports?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && !data.aggregateOnly) {
        setReports(data.reports || []);
      }
    } finally {
      setLoadingList(false);
    }
  }, [token, user.role, statusFilter, severityFilter, searchQuery]);

  const fetchCaseDetail = useCallback(
    async (id: string) => {
      setLoadingDetail(true);
      setActionNotice('');
      setConfirmPdpDelete(false);
      try {
        const res = await fetch(`/api/staff/reports/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok && data.report) {
          setCaseDetail(data.report);
          setForwardSeverity(data.report.severity);
          if (data.report.assignedBkId) setForwardBkId(data.report.assignedBkId);
        }
      } finally {
        setLoadingDetail(false);
      }
    },
    [token]
  );

  const loadCurhatAndSlots = useCallback(async () => {
    if (user.role === 'bk') {
      const [cRes, sRes] = await Promise.all([
        fetch('/api/staff/curhat/requests', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/staff/curhat/slots', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (cRes.ok) {
        const d = await cRes.json();
        setCurhatRequests(d.requests || []);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        setSlots(d.slots || []);
      }
    } else if (user.role === 'operator') {
      const sRes = await fetch('/api/staff/curhat/slots', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (sRes.ok) {
        const d = await sRes.json();
        setSlots(d.slots || []);
      }
    }
  }, [token, user.role]);

  useEffect(() => {
    if (!sessionExpiresAt) {
      setSessionRemainingText('');
      return;
    }
    const updateTick = () => {
      const sec = Math.max(0, Math.floor((new Date(sessionExpiresAt).getTime() - Date.now()) / 1000));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      setSessionRemainingText(`${mm}:${ss}`);
    };
    updateTick();
    const id = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(id);
  }, [sessionExpiresAt]);

  useEffect(() => {
    if (user.role === 'student') return;
    fetchInbox();
    fetchNotifications();
    fetchStats();
    if (['operator', 'bk', 'admin'].includes(user.role)) {
      fetch('/api/auth/2fa/status', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((d) => setTwoFaEnabled(Boolean(d.enabled)))
        .catch(() => {});

      fetch('/api/staff/bk-list', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((d) => {
          if (d.counselors) {
            setBkList(d.counselors);
            if (d.counselors[0]) setForwardBkId(d.counselors[0].id);
          }
        })
        .catch(() => {});

      fetch('/api/staff/templates', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((d) => {
          if (d.templates) setTemplates(d.templates);
        })
        .catch(() => {});

      fetch('/api/staff/email-outbox', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((d) => setEmailOutbox(d.emails || []))
        .catch(() => {});
    }
  }, [user.role, token, fetchInbox, fetchNotifications, fetchStats]);

  const loadAdminSettings = useCallback(() => {
    fetch('/api/staff/settings', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => {
        setSettingsForm({
          bkHours: d.bkHours || '',
          bkRoom: d.bkRoom || '',
          bkWhatsapp: d.bkWhatsapp || '',
          bkEmail: d.bkEmail || '',
          staffAlertEmail: d.staffAlertEmail || '',
          emergencyContacts: d.emergencyContacts || [],
          emergencyKeywordsText: (d.emergencyKeywords || []).join(', '),
          replyTemplatesText: (d.replyTemplates || []).join('\n'),
          retentionArchiveDays: d.retentionArchiveDays ?? 180,
          retentionDeleteDays: d.retentionDeleteDays ?? 365,
          requireStaff2fa: Boolean(d.requireStaff2fa),
          retentionPreview: d.retentionPreview,
        });
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (activeTab === 'curhat') {
      loadCurhatAndSlots();
    }
    if (activeTab === 'stats') {
      fetchStats();
    }
    if (activeTab === 'students' && ['operator', 'admin'].includes(user.role)) {
      fetch('/api/staff/students', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((d) => setStudents(d.students || []))
        .catch(() => {});
    }
    if (activeTab === 'feedback' && user.role === 'admin') {
      fetch('/api/staff/feedback', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((d) => {
          setAdminFeedback(d.items || []);
          setFeedbackTrends(d.trends || null);
        })
        .catch(() => {});
    }
    if (activeTab === 'audit' && ['admin', 'bk'].includes(user.role)) {
      fetchAuditLogs();
    }
    if (activeTab === 'settings' && user.role === 'admin') {
      loadAdminSettings();
    }
  }, [activeTab, user.role, token, loadCurhatAndSlots, fetchStats, fetchAuditLogs, loadAdminSettings]);

  if (user.role === 'student') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 pb-20 md:pb-12">
        <div className="maung-card p-8 space-y-4">
          <div className="flex items-center gap-3 text-[var(--brand-ink)]">
            <Lock className="w-6 h-6 text-[var(--brand-primary)]" />
            <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">
              Halo, {user.fullName} ({user.className || 'Siswa'})
            </h1>
          </div>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Akun siswa terverifikasi aktif. Sesuai prinsip hak akses minimal, akun siswa tidak
            memiliki akses ke dashboard staf. Gunakan menu <strong>Curhat ke BK</strong> untuk
            berkonsultasi dengan Guru BK.
          </p>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    await fetchNotifications();
  };

  const runCaseAction = async (payload: Record<string, unknown>, successMsg: string) => {
    if (!caseDetail) return;
    setActionNotice('');
    const res = await fetch(`/api/staff/reports/${caseDetail.id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionNotice(data.error || 'Aksi gagal.');
      return;
    }
    setActionNotice(successMsg);
    setClarifyInput('');
    setPrankReason('');
    setStatusNote('');
    setReferReason('');
    await fetchCaseDetail(caseDetail.id);
    await fetchInbox();
  };

  const sendStaffChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseDetail || !chatInput.trim()) return;
    const res = await fetch(`/api/staff/reports/${caseDetail.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ body: chatInput }),
    });
    const data = await res.json();
    if (res.ok && data.message) {
      setCaseDetail({ ...caseDetail, messages: [...caseDetail.messages, data.message] });
      setChatInput('');
    }
  };

  const addCounselingNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseDetail || !newCounselingNote.trim()) return;
    const res = await fetch(`/api/staff/reports/${caseDetail.id}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ body: newCounselingNote }),
    });
    const data = await res.json();
    if (res.ok && data.note) {
      setCaseDetail({
        ...caseDetail,
        counselingNotes: [data.note, ...caseDetail.counselingNotes],
      });
      setNewCounselingNote('');
      setActionNotice('Catatan konseling privat tersimpan terenkripsi.');
    }
  };

  const updateFeedbackStatus = async (
    id: string,
    status: string,
    publicReply: string,
    rejectReason?: string
  ) => {
    const res = await fetch(`/api/staff/feedback/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status, publicReply, rejectReason }),
    });
    const data = await res.json();
    if (res.ok) {
      const refreshed = await fetch('/api/staff/feedback', {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => r.json());
      setAdminFeedback(refreshed.items || []);
    } else {
      setActionNotice(data.error || 'Gagal memperbarui masukan.');
    }
  };

  const verifyStudent = async (id: string, verified: boolean) => {
    await fetch(`/api/staff/students/${id}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ verified }),
    });
    const refreshed = await fetch('/api/staff/students', {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json());
    setStudents(refreshed.students || []);
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/staff/curhat/slots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        slotStart: `${newSlotDate}T${newSlotStart}:00+07:00`,
        slotEnd: `${newSlotDate}T${newSlotEnd}:00+07:00`,
        mode: newSlotMode,
      }),
    });
    if (res.ok) await loadCurhatAndSlots();
  };

  const handleDeleteSlot = async (id: string) => {
    const res = await fetch(`/api/staff/curhat/slots/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) await loadCurhatAndSlots();
  };

  const activeCurhat = curhatRequests.find((c) => c.id === selectedCurhatId) || null;

  const handleBkReplyCurhat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCurhat || (!bkReplyBody.trim() && !bkReplyFile)) return;
    const fd = new FormData();
    fd.append('body', bkReplyBody);
    if (bkReplyFile) fd.append('attachment', bkReplyFile);
    const res = await fetch(`/api/staff/curhat/requests/${activeCurhat.id}/reply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    if (res.ok) {
      setBkReplyBody('');
      setBkReplyFile(null);
      await loadCurhatAndSlots();
    }
  };

  const handleBkUpdateCurhatStatus = async (reqId: string, status: string) => {
    const res = await fetch(`/api/staff/curhat/requests/${reqId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await loadCurhatAndSlots();
  };

  const saveAdminSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSettingsMsg('');
    const res = await fetch('/api/staff/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        bkHours: settingsForm.bkHours,
        bkRoom: settingsForm.bkRoom,
        bkWhatsapp: settingsForm.bkWhatsapp,
        bkEmail: settingsForm.bkEmail,
        staffAlertEmail: settingsForm.staffAlertEmail,
        emergencyContacts: settingsForm.emergencyContacts,
        emergencyKeywords: settingsForm.emergencyKeywordsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        replyTemplates: settingsForm.replyTemplatesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        retentionArchiveDays: settingsForm.retentionArchiveDays,
        retentionDeleteDays: settingsForm.retentionDeleteDays,
        requireStaff2fa: settingsForm.requireStaff2fa,
      }),
    });
    if (res.ok) {
      setSettingsMsg('Pengaturan sekolah, keamanan 2FA, dan kebijakan retensi disimpan.');
      loadAdminSettings();
    }
  };

  const runRetentionNow = async () => {
    setSettingsMsg('');
    const res = await fetch('/api/staff/retention/run', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      setSettingsMsg(
        `Pembersihan retensi selesai: ${data.archivedCount} kasus diarsipkan, ${data.deletedCount} kasus lama dihapus permanen.`
      );
      loadAdminSettings();
      fetchInbox();
      fetchStats();
    }
  };

  const handleExportCasePdf = async () => {
    if (!caseDetail) return;
    setExportingPdf(true);
    try {
      const res = await fetch(`/api/staff/reports/${caseDetail.id}/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.exportData) {
        setActionNotice(data.error || 'Gagal menyiapkan ringkasan PDF.');
        return;
      }
      const d = data.exportData as {
        caseId: string;
        category: string;
        severity: string;
        status: string;
        isEmergency: boolean;
        reportedName: string;
        reportedTraits: string;
        reportedClass: string;
        incidentDate: string;
        locationType: string;
        locationDetail: string;
        chronology: string;
        needsMoreInvestigation: boolean;
        closeReason: string;
        createdAt: string;
        witnesses: string[];
        referrals: Array<{ targetParty: string; reason: string; createdAt: string }>;
        events: Array<{ actorLabel: string; description: string; createdAt: string }>;
      };

      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 44;
      const maxWidth = 507;
      let y = 50;

      const writeLine = (text: string, fontSize = 10, bold = false) => {
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
        const lines = doc.splitTextToSize(text, maxWidth) as string[];
        for (const ln of lines) {
          if (y > 780) {
            doc.addPage();
            y = 50;
          }
          doc.text(ln, margin, y);
          y += fontSize * 1.45;
        }
      };

      writeLine('UNSEND — RINGKASAN KASUS BK SMA NEGERI 1 TASIKMALAYA', 13, true);
      writeLine(
        `Dokumen ini tidak memuat kontak sukarela pelapor maupun catatan konseling privat.`,
        9,
        false
      );
      y += 8;
      writeLine(`ID Kasus: ${d.caseId}`, 10, true);
      writeLine(`Kategori: ${d.category} | Status: ${d.status} | Prioritas: ${d.severity}`, 10);
      writeLine(`Tanggal Masuk: ${formatWibDateTime(d.createdAt)}`, 10);
      writeLine(
        `Terlapor: ${d.reportedName} (${d.reportedClass}) | Ciri: ${d.reportedTraits}`,
        10
      );
      writeLine(
        `Kejadian: ${d.incidentDate} | Lokasi: ${d.locationDetail} (${d.locationType})`,
        10
      );
      y += 6;
      writeLine('Kronologi:', 11, true);
      writeLine(d.chronology, 10);
      y += 6;
      writeLine(
        `Saksi: ${d.witnesses.length > 0 ? d.witnesses.join(', ') : 'Belum ada saksi (Butuh penelusuran tambahan)'}`,
        10
      );
      if (d.referrals.length > 0) {
        y += 6;
        writeLine('Rujukan Kasus:', 11, true);
        for (const r of d.referrals) {
          writeLine(`- ${r.targetParty}: ${r.reason} (${formatWibDateTime(r.createdAt)})`, 9);
        }
      }
      if (d.events.length > 0) {
        y += 6;
        writeLine('Linimasa Penanganan:', 11, true);
        for (const ev of d.events) {
          writeLine(`- ${formatWibDateTime(ev.createdAt)} | ${ev.actorLabel}: ${ev.description}`, 9);
        }
      }

      doc.save(`Unsend_Ringkasan_${d.caseId.slice(0, 12)}.pdf`);
      setActionNotice('Ringkasan kasus PDF diunduh dan tercatat di Audit Log.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePdpDeleteCase = async () => {
    if (!caseDetail) return;
    const res = await fetch(`/api/staff/reports/${caseDetail.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ reason: 'Penghapusan data sesuai permintaan / prinsip UU PDP.' }),
    });
    if (res.ok) {
      setSelectedId(null);
      setCaseDetail(null);
      setConfirmPdpDelete(false);
      await fetchInbox();
      await fetchStats();
    }
  };

  const start2faSetup = async () => {
    setTwoFaMsg('');
    const res = await fetch('/api/auth/2fa/setup', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && data.otpauthUri) {
      const qrDataUrl = await QRCode.toDataURL(data.otpauthUri, { width: 170, margin: 1 });
      setTwoFaSetupData({
        secretBase32: data.secretBase32,
        otpauthUri: data.otpauthUri,
        qrDataUrl,
      });
    }
  };

  const enable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaMsg('');
    const res = await fetch('/api/auth/2fa/enable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code: twoFaVerifyCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setTwoFaMsg(data.error || 'Gagal mengaktifkan 2FA.');
      return;
    }
    setTwoFaEnabled(true);
    setTwoFaSetupData(null);
    setTwoFaVerifyCode('');
    setTwoFaMsg('2FA berhasil diaktifkan pada akun ini.');
  };

  const disable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaMsg('');
    const res = await fetch('/api/auth/2fa/disable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password: twoFaDisablePass, code: twoFaVerifyCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setTwoFaMsg(data.error || 'Gagal menonaktifkan 2FA.');
      return;
    }
    setTwoFaEnabled(false);
    setTwoFaVerifyCode('');
    setTwoFaDisablePass('');
    setTwoFaMsg('2FA dinonaktifkan.');
  };

  const navItems: Array<{
    id: 'inbox' | 'curhat' | 'stats' | 'students' | 'feedback' | 'settings' | 'audit';
    label: string;
    icon: React.ReactNode;
    visible: boolean;
  }> = [
    {
      id: 'inbox',
      label: 'Jalur A (Anonim)',
      icon: <Inbox className="w-4 h-4 shrink-0" strokeWidth={1.6} />,
      visible: user.role !== 'principal',
    },
    {
      id: 'curhat',
      label: user.role === 'bk' ? 'Jalur B & Jadwal' : 'Jadwal Konseling',
      icon: <MessageSquareHeart className="w-4 h-4 shrink-0" strokeWidth={1.6} />,
      visible: ['bk', 'operator'].includes(user.role),
    },
    {
      id: 'stats',
      label: 'Statistik Agregat',
      icon: <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.6} />,
      visible: true,
    },
    {
      id: 'students',
      label: 'Verifikasi Siswa',
      icon: <Users className="w-4 h-4 shrink-0" strokeWidth={1.6} />,
      visible: ['operator', 'admin'].includes(user.role),
    },
    {
      id: 'feedback',
      label: 'Kritik & Saran',
      icon: <MessageSquare className="w-4 h-4 shrink-0" strokeWidth={1.6} />,
      visible: user.role === 'admin',
    },
    {
      id: 'settings',
      label: 'Pengaturan',
      icon: <Settings className="w-4 h-4 shrink-0" strokeWidth={1.6} />,
      visible: user.role === 'admin',
    },
    {
      id: 'audit',
      label: 'Audit Log',
      icon: <UserCheck className="w-4 h-4 shrink-0" strokeWidth={1.6} />,
      visible: ['admin', 'bk'].includes(user.role),
    },
  ];

  const activeNavLabel =
    navItems.find((item) => item.id === activeTab)?.label || 'Dashboard Staf';

  const renderSidebarInner = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-6">
        <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <SchoolIdentityLockup size="sidebar" showWordmark compactSub />
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Tutup menu samping"
              className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="px-4">
          <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-1.5">
            <StatusBadge label={ROLE_LABELS[user.role]} tone="amber" />
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate pt-0.5">
              {user.fullName}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              Portal Staf Sekolah Aman
            </p>
          </div>
        </div>

        <nav aria-label="Menu Dashboard Staf" className="px-3 space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3.5 rounded-[12px] flex items-center gap-3 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>
      </div>

      <div className="p-3 border-t border-[var(--border-subtle)] space-y-1.5">
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full min-h-[42px] px-3.5 rounded-[12px] flex items-center gap-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
        )}
        {onNavigateHome && (
          <button
            type="button"
            onClick={onNavigateHome}
            className="w-full min-h-[42px] px-3.5 rounded-[12px] flex items-center gap-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Kembali ke Portal Publik</span>
          </button>
        )}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[42px] px-3.5 rounded-[12px] flex items-center gap-3 text-xs font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-soft)] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Sesi Staf</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 h-screen overflow-y-auto">
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] z-10 overflow-y-auto">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar Staf */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Buka menu dashboard"
                className="lg:hidden min-w-[44px] min-h-[44px] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-lg sm:text-xl font-bold text-[var(--text-primary)] truncate">
                    {user.role === 'principal'
                      ? 'Ringkasan Agregat Layanan BK'
                      : activeNavLabel}
                  </h1>
                  <StatusBadge label={ROLE_LABELS[user.role]} tone="ink" />
                </div>
                {sessionRemainingText && (
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[var(--text-muted)]">
                    <span className="font-mono-tabular">
                      Sesi kedaluwarsa dalam {sessionRemainingText}
                    </span>
                    {onRefreshSession && (
                      <button
                        type="button"
                        onClick={() => {
                          onRefreshSession();
                          showToast('Masa sesi diperpanjang 30 menit.', 'info');
                        }}
                        className="text-[var(--brand-ink)] font-semibold hover:underline cursor-pointer"
                      >
                        Perpanjang 30 menit
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['operator', 'bk', 'admin'].includes(user.role) && (
                <button
                  type="button"
                  onClick={() => setShow2faPanel((v) => !v)}
                  className="min-h-[44px] px-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck
                    className={`w-4 h-4 ${
                      twoFaEnabled ? 'text-[var(--sage-text)]' : 'text-[var(--brand-ink)]'
                    }`}
                  />
                  <span>2FA: {twoFaEnabled ? 'Aktif' : 'Nonaktif'}</span>
                </button>
              )}

              {user.role !== 'principal' && (
                <button
                  type="button"
                  onClick={() => setShowNotifPanel((v) => !v)}
                  className="min-h-[44px] px-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-[var(--brand-primary)]" />
                  <span>Notifikasi ({unreadCount})</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      {/* 2FA Management Drawer */}
      {show2faPanel && ['operator', 'bk', 'admin'].includes(user.role) && (
        <section className="maung-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display font-semibold text-base text-[var(--text-primary)]">
              <ShieldCheck className="w-5 h-5 text-[var(--brand-primary)]" />
              <span>Autentikasi Dua Langkah (2FA TOTP)</span>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge
                label={twoFaEnabled ? 'Aktif' : 'Belum diaktifkan'}
                tone={twoFaEnabled ? 'sage' : 'neutral'}
              />
              <button
                type="button"
                onClick={() => setShow2faPanel(false)}
                aria-label="Tutup panel 2FA"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {twoFaMsg && (
            <p className="rounded-xl bg-[var(--brand-soft)] text-[var(--brand-ink)] px-4 py-2.5 text-xs font-medium">
              {twoFaMsg}
            </p>
          )}

          {!twoFaEnabled ? (
            !twoFaSetupData ? (
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <p className="text-[var(--text-secondary)]">
                  Lindungi akun staf dengan kode 6 angka dari aplikasi Authenticator (Google
                  Authenticator / Authy).
                </p>
                <button
                  type="button"
                  onClick={start2faSetup}
                  className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer transition-colors"
                >
                  Atur 2FA Sekarang
                </button>
              </div>
            ) : (
              <form onSubmit={enable2fa} className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-2 text-xs">
                  <img
                    src={twoFaSetupData.qrDataUrl}
                    alt="QR Code 2FA"
                    className="w-40 h-40 rounded-xl bg-white p-2 border border-[var(--border-subtle)]"
                  />
                  <p className="font-mono-tabular font-semibold text-[var(--text-primary)] break-all">
                    Kunci Manual: {twoFaSetupData.secretBase32}
                  </p>
                </div>
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-[var(--text-primary)]">
                    Masukkan kode 6 angka dari aplikasi Authenticator untuk mengaktifkan:
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={twoFaVerifyCode}
                    onChange={(e) => setTwoFaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-tabular text-base tracking-[0.2em]"
                  />
                  <button
                    type="submit"
                    disabled={twoFaVerifyCode.length !== 6}
                    className="min-h-[44px] px-5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    Aktifkan 2FA
                  </button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={disable2fa} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">Kata sandi saat ini</label>
                <input
                  type="password"
                  value={twoFaDisablePass}
                  onChange={(e) => setTwoFaDisablePass(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">Kode 2FA 6 angka</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={twoFaVerifyCode}
                  onChange={(e) => setTwoFaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-tabular text-xs"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl border border-red-300 dark:border-red-800 text-[var(--danger-text)] text-xs font-semibold cursor-pointer"
              >
                Nonaktifkan 2FA
              </button>
            </form>
          )}
        </section>
      )}

      {/* In-App Notifications & Email Outbox Drawer */}
      {showNotifPanel && (
        <section className="maung-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Notifikasi Dalam Aplikasi & Log Email
            </h2>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs font-semibold text-[var(--brand-ink)] hover:underline cursor-pointer"
                >
                  Tandai semua sudah dibaca
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNotifPanel(false)}
                aria-label="Tutup panel notifikasi"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Belum ada notifikasi.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      n.isUrgent && !n.isRead
                        ? 'border-red-300 bg-[var(--danger-soft)] text-[var(--danger-text)]'
                        : n.isRead
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                        : 'border-[var(--brand-primary)] bg-[var(--brand-soft)]/50 text-[var(--text-primary)]'
                    }`}
                  >
                    <p className="font-semibold">{n.title}</p>
                    <p>{n.body}</p>
                    <p className="font-mono-tabular opacity-75">{formatWibDateTime(n.createdAt)}</p>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              <p className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>Riwayat Notifikasi Email Staf</span>
              </p>
              {emailOutbox.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Belum ada email dikirim.</p>
              ) : (
                emailOutbox.map((em) => (
                  <div
                    key={em.id}
                    className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs space-y-0.5"
                  >
                    <p className="font-semibold text-[var(--text-primary)]">{em.subject}</p>
                    <p className="text-[var(--text-muted)] font-mono-tabular">
                      Ke: {em.toEmail} · {em.status} · {formatWibDateTime(em.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* INBOX TAB (JALUR A) — Filter di atas, tabel/kartu tenang */}
      {activeTab === 'inbox' && (
        <div className="space-y-5">
          {/* Top Filter Bar */}
          <div className="maung-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-6 relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kategori, kronologi, atau terlapor..."
                aria-label="Cari laporan masuk"
                className="w-full min-h-[44px] pl-10 pr-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>

            <div className="lg:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter status"
                className="w-full min-h-[44px] px-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium"
              >
                <option value="all">Semua Status</option>
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 flex gap-2">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                aria-label="Filter tingkat keparahan"
                className="flex-1 min-h-[44px] px-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium"
              >
                <option value="all">Semua Prioritas</option>
                {Object.entries(SEVERITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={fetchInbox}
                aria-label="Segarkan inbox"
                className="min-w-[44px] min-h-[44px] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-muted)] flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-3">
              {loadingList ? (
                <div className="space-y-3">
                  <SkeletonCard lines={2} />
                  <SkeletonCard lines={2} />
                </div>
              ) : reports.length === 0 ? (
                <EmptyState
                  title="Belum ada laporan yang cocok"
                  message="Ubah kata kunci pencarian atau filter status di atas untuk melihat laporan lainnya."
                  actionLabel="Reset Filter"
                  onAction={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setSeverityFilter('all');
                  }}
                />
              ) : (
                reports.map((rep) => {
                  const isSelected = selectedId === rep.id;
                  const sla = getSlaStatus(rep.createdAt, rep.isEmergency, rep.status);
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(rep.id);
                        fetchCaseDetail(rep.id);
                      }}
                      className={`w-full text-left rounded-[20px] border p-4 space-y-2.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]/70 shadow-sm'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5">
                          {rep.isEmergency && <StatusBadge label="DARURAT" tone="danger" />}
                          <StatusBadge
                            label={STATUS_LABELS[rep.status]}
                            tone={getReportStatusTone(rep.status, false)}
                          />
                        </div>
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          {formatWibDateTime(rep.createdAt)}
                        </span>
                      </div>

                      <h3 className="font-display font-semibold text-base text-[var(--text-primary)]">
                        {rep.category}
                      </h3>

                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {rep.chronologySnippet}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] pt-1">
                        <span
                          className={`font-mono-tabular font-medium ${
                            sla.overdue ? 'text-[var(--danger-text)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {sla.label}
                        </span>
                        {rep.needsMoreInvestigation && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--text-muted)]">Butuh penelusuran tambahan</span>
                          </>
                        )}
                        {rep.relatedReportsCount > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--accent-warm)] font-medium">
                              {rep.relatedReportsCount} laporan terkait
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

          <div className="lg:col-span-7">
            {!selectedId ? (
              <div className="maung-card p-10 text-center space-y-2">
                <ClipboardList className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
                <p className="font-display font-semibold text-base text-[var(--text-primary)]">
                  Pilih laporan dari inbox
                </p>
                <p className="text-sm text-[var(--text-secondary)]">
                  Detail kronologi, bukti, chat anonim, target SLA, dan tombol rujukan tampil di sini.
                </p>
              </div>
            ) : loadingDetail || !caseDetail ? (
              <div className="maung-card p-8">
                <MaungEyesLoader label="Memuat detail kasus..." />
              </div>
            ) : (
              <div className="maung-card p-5 sm:p-7 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusBadge
                        label={STATUS_LABELS[caseDetail.status]}
                        tone={getReportStatusTone(caseDetail.status, false)}
                      />
                      <StatusBadge
                        label={`Prioritas: ${SEVERITY_LABELS[caseDetail.severity]}`}
                        tone={caseDetail.severity === 'darurat' || caseDetail.severity === 'tinggi' ? 'danger' : 'neutral'}
                      />
                      {caseDetail.isEmergency && <StatusBadge label="Darurat" tone="danger" />}
                      {caseDetail.needsMoreInvestigation && (
                        <StatusBadge label="Butuh penelusuran" tone="amber" />
                      )}
                    </div>
                    <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                      {caseDetail.category}
                    </h2>
                    <p className="text-xs font-mono-tabular text-[var(--text-muted)] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {getSlaStatus(caseDetail.createdAt, caseDetail.isEmergency, caseDetail.status).label} · Masuk{' '}
                        {formatWibDateTime(caseDetail.createdAt)}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={exportingPdf}
                      onClick={handleExportCasePdf}
                      className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-muted)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                      <span>{exportingPdf ? 'Menyiapkan...' : 'Ekspor PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fetchCaseDetail(caseDetail.id)}
                      className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5 hover:bg-[var(--bg-muted)] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Segarkan</span>
                    </button>
                  </div>
                </div>

                {caseDetail.relatedReportsCount > 1 && (
                  <div className="rounded-2xl bg-[var(--accent-warm-soft)] border border-[var(--border-subtle)] p-4 text-xs sm:text-sm text-[var(--text-primary)] flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[var(--accent-warm)] shrink-0 mt-0.5" />
                    <span>
                      <strong>Penanda Pola:</strong> Terdapat{' '}
                      <strong>{caseDetail.relatedReportsCount} laporan terpisah</strong> yang
                      menyebut pihak terlapor serupa. Ini hanya indikator penelusuran BK, bukan
                      bukti dan tidak memicu sanksi otomatis.
                    </span>
                  </div>
                )}

                {actionNotice && (
                  <div className="rounded-2xl bg-[var(--sage-soft)] border border-[var(--border-subtle)] px-4 py-3 text-sm font-medium text-[var(--sage-text)]">
                    {actionNotice}
                  </div>
                )}

                {/* Report Details */}
                <div className="space-y-3 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[var(--bg-canvas)] p-4 rounded-2xl border border-[var(--border-subtle)]">
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">Terlapor (Internal Staf)</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {caseDetail.reportedName || '(Tanpa nama)'}{' '}
                        {caseDetail.reportedClass ? `· ${caseDetail.reportedClass}` : ''}
                      </span>
                      {caseDetail.reportedTraits && (
                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                          Ciri: {caseDetail.reportedTraits}
                        </p>
                      )}
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">Waktu & Lokasi</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {caseDetail.incidentDate} · {LOCATION_LABELS[caseDetail.locationType]}
                      </span>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        {caseDetail.locationDetail} · {caseDetail.involvedCount} orang terlibat
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-xs font-semibold text-[var(--text-muted)]">Kronologi Lengkap</h3>
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                      {caseDetail.chronology}
                    </p>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-[var(--border-subtle)]">
                    <h3 className="text-xs font-semibold text-[var(--text-muted)]">Daftar Saksi</h3>
                    {caseDetail.witnesses.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Pelapor belum memiliki saksi (Butuh penelusuran tambahan).
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[var(--text-primary)]">
                        {caseDetail.witnesses.map((w, i) => (
                          <li key={w.id || i}>
                            • {w.name} {w.className ? `(${w.className})` : ''}{' '}
                            {w.contact ? `— ${w.contact}` : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {caseDetail.attachments.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[var(--border-subtle)]">
                      <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                        Bukti Lampiran (Bebas EXIF · Tautan Terbatas)
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {caseDetail.attachments.map((att) => (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--brand-ink)] hover:underline min-h-[40px]"
                          >
                            <FileText className="w-4 h-4" />
                            <span>{att.originalName}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {(caseDetail.hasVoluntaryContact || caseDetail.hasIdentityDisclosed) && (
                    <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] space-y-1 text-xs">
                      <p className="font-semibold text-[var(--text-primary)]">
                        Informasi Sukarela Pelapor
                      </p>
                      {user.role === 'bk' ? (
                        <>
                          {caseDetail.voluntaryContact && (
                            <p>Kontak tindak lanjut: {caseDetail.voluntaryContact}</p>
                          )}
                          {caseDetail.identityDisclosed && (
                            <p>Identitas sukarela: {caseDetail.identityDisclosed}</p>
                          )}
                        </>
                      ) : (
                        <p className="text-[var(--text-muted)]">
                          Terenkripsi — hanya dapat dilihat oleh Guru BK yang menangani.
                        </p>
                      )}
                    </div>
                  )}

                  {caseDetail.referrals && caseDetail.referrals.length > 0 && (
                    <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1.5 text-xs">
                      <p className="font-semibold text-[var(--text-primary)]">Riwayat Rujukan</p>
                      {caseDetail.referrals.map((rf) => (
                        <p key={rf.id} className="text-[var(--text-secondary)]">
                          • Dirujuk ke <strong>{rf.targetParty}</strong>: {rf.reason} (
                          {formatWibDateTime(rf.createdAt)})
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Chat Anonim */}
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[var(--brand-primary)]" />
                    <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Chat Anonim dengan Pelapor
                    </h3>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-2.5 p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                    {caseDetail.messages.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] text-center py-4">
                        Belum ada percakapan. Gunakan template balasan atau tulis pesan empatik.
                      </p>
                    ) : (
                      caseDetail.messages.map((m) => (
                        <div key={m.id} className="space-y-0.5 text-xs">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {m.senderLabel}{' '}
                            <span className="font-normal text-[var(--text-muted)] font-mono-tabular">
                              · {formatWibDateTime(m.createdAt)}
                            </span>
                          </span>
                          <p className="text-[var(--text-secondary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2">
                            {m.body}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  {templates.length > 0 && ['operator', 'bk'].includes(user.role) && (
                    <div className="flex flex-wrap gap-1.5">
                      {templates.map((tpl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setChatInput(tpl)}
                          className="text-[11px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] cursor-pointer text-left"
                        >
                          Template #{idx + 1}
                        </button>
                      ))}
                    </div>
                  )}

                  {['operator', 'bk'].includes(user.role) && (
                    <form onSubmit={sendStaffChat} className="flex gap-2">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Kirim balasan empatik ke pelapor..."
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                      />
                      <button
                        type="submit"
                        disabled={!chatInput.trim()}
                        className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <Send className="w-4 h-4" />
                        <span>Kirim</span>
                      </button>
                    </form>
                  )}
                </div>

                {/* Staff Actions */}
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
                  <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Tindakan Penanganan
                  </h3>

                  {['operator', 'admin'].includes(user.role) && (
                    <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-3">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Teruskan Kasus ke Guru BK
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={forwardBkId}
                          onChange={(e) => setForwardBkId(e.target.value)}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                        >
                          {bkList.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.fullName}
                            </option>
                          ))}
                        </select>
                        <select
                          value={forwardSeverity}
                          onChange={(e) => setForwardSeverity(e.target.value as ReportSeverity)}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                        >
                          <option value="rendah">Keparahan: Rendah</option>
                          <option value="sedang">Keparahan: Sedang</option>
                          <option value="tinggi">Keparahan: Tinggi</option>
                          <option value="darurat">Keparahan: Darurat</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            runCaseAction(
                              {
                                action: 'forward_to_bk',
                                assignedBkId: forwardBkId,
                                severity: forwardSeverity,
                              },
                              'Laporan berhasil diteruskan ke Guru BK.'
                            )
                          }
                          className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <span>Teruskan ke BK</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {['operator', 'bk'].includes(user.role) && (
                    <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Minta Klarifikasi ke Pelapor
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={clarifyInput}
                          onChange={(e) => setClarifyInput(e.target.value)}
                          placeholder="Tulis pertanyaan klarifikasi tanpa memaksa identitas..."
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            runCaseAction(
                              { action: 'request_clarification', message: clarifyInput },
                              'Permintaan klarifikasi terkirim ke chat anonim.'
                            )
                          }
                          className="min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold cursor-pointer"
                        >
                          Minta Klarifikasi
                        </button>
                      </div>
                    </div>
                  )}

                  {['bk', 'admin'].includes(user.role) && (
                    <>
                      <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Perbarui Status Penanganan BK
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={nextStatus}
                            onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                          >
                            <option value="verifikasi">Verifikasi BK</option>
                            <option value="ditangani">Ditangani</option>
                            <option value="selesai">Selesai (wajib isi hasil akhir)</option>
                            <option value="ditutup">Ditutup (wajib isi alasan)</option>
                          </select>
                          <input
                            type="text"
                            value={statusNote}
                            onChange={(e) => setStatusNote(e.target.value)}
                            placeholder="Catatan status / hasil akhir..."
                            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              runCaseAction(
                                { action: 'update_status', status: nextStatus, note: statusNote },
                                'Status laporan berhasil diperbarui.'
                              )
                            }
                            className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Simpan Status</span>
                          </button>
                        </div>
                      </div>

                      {/* Rujukan Kasus */}
                      <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Rujuk Kasus (Kolaborasi / Pihak Berwenang)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={referTarget}
                            onChange={(e) => setReferTarget(e.target.value)}
                            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                          >
                            {REFERRAL_TARGETS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={referReason}
                            onChange={(e) => setReferReason(e.target.value)}
                            placeholder="Wajib isi alasan rujukan..."
                            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              runCaseAction(
                                { action: 'refer', targetParty: referTarget, reason: referReason },
                                `Kasus berhasil dirujuk ke ${referTarget}.`
                              )
                            }
                            className="min-h-[44px] px-4 rounded-xl bg-[var(--accent-warm)] hover:bg-[var(--accent-warm-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Rujuk Kasus
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2">
                    <p className="text-xs font-semibold text-[var(--danger-text)] flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Tandai Dicurigai Iseng / Tutup Laporan</span>
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={prankReason}
                        onChange={(e) => setPrankReason(e.target.value)}
                        placeholder="Wajib isi alasan penandaan iseng..."
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          runCaseAction(
                            { action: 'mark_prank', reason: prankReason },
                            'Laporan ditandai dicurigai iseng dan ditutup dengan catatan.'
                          )
                        }
                        className="min-h-[44px] px-4 rounded-xl border border-red-300 dark:border-red-800 text-[var(--danger-text)] hover:bg-[var(--danger-soft)] text-xs font-semibold cursor-pointer"
                      >
                        Tandai Iseng
                      </button>
                    </div>
                  </div>

                  {user.role === 'admin' && (
                    <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900 bg-[var(--danger-soft)]/50 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs">
                        <p className="font-semibold text-[var(--danger-text)]">
                          Penghapusan Data Permanen (Prinsip UU PDP)
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          Menghapus kasus ini beserta file lampiran dan mencatatnya di Audit Log.
                        </p>
                      </div>
                      {!confirmPdpDelete ? (
                        <button
                          type="button"
                          onClick={() => setConfirmPdpDelete(true)}
                          className="min-h-[40px] px-3.5 rounded-xl border border-red-300 dark:border-red-800 text-[var(--danger-text)] text-xs font-semibold cursor-pointer"
                        >
                          Hapus Kasus
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmPdpDelete(false)}
                            className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={handlePdpDeleteCase}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--danger)] text-[#FAF7F0] text-xs font-semibold cursor-pointer"
                          >
                            Konfirmasi Hapus Permanen
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Private Counseling Notes */}
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[var(--accent-warm)]" />
                    <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Catatan Konseling Privat (Terenkripsi · Khusus Guru BK Penulis)
                    </h3>
                  </div>

                  {user.role !== 'bk' ? (
                    <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-xl p-3.5">
                      Akses ditolak: Sesuai prinsip privasi minimum, Operator dan Admin tidak dapat
                      melihat isi catatan konseling Guru BK.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <form onSubmit={addCounselingNote} className="space-y-2">
                        <textarea
                          rows={3}
                          value={newCounselingNote}
                          onChange={(e) => setNewCounselingNote(e.target.value)}
                          placeholder="Tulis catatan asesmen atau rencana pendampingan pemulihan..."
                          className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                        />
                        <button
                          type="submit"
                          disabled={!newCounselingNote.trim()}
                          className="min-h-[44px] px-4 rounded-xl bg-[var(--accent-warm)] hover:bg-[var(--accent-warm-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          Simpan Catatan Privat Terenkripsi
                        </button>
                      </form>

                      {caseDetail.counselingNotes.map((n) => (
                        <div
                          key={n.id}
                          className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1 text-xs"
                        >
                          <p className="text-[var(--text-primary)] leading-relaxed">{n.body}</p>
                          <p className="text-[var(--text-muted)] font-mono-tabular">
                            {formatWibDateTime(n.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {/* JALUR B & SCHEDULING TAB */}
      {activeTab === 'curhat' && ['bk', 'operator'].includes(user.role) && (
        <div className="space-y-8">
          {user.role === 'bk' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Curhat Masuk (Jalur B)
                </h2>
                {curhatRequests.length === 0 ? (
                  <EmptyState
                    title="Belum ada curhat masuk"
                    message="Permintaan curhat pribadi yang dikirim siswa akan tampil rapi di daftar ini."
                  />
                ) : (
                  curhatRequests.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCurhatId(c.id)}
                      className={`w-full text-left p-4 rounded-[20px] border space-y-2 cursor-pointer transition-colors ${
                        selectedCurhatId === c.id
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]/70 shadow-sm'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge
                            label={CURHAT_STATUS_LABELS[c.status] || c.status}
                            tone={c.status === 'selesai' ? 'sage' : c.urgency === 'segera' ? 'danger' : 'amber'}
                          />
                          {c.urgency === 'segera' && <StatusBadge label="Segera" tone="danger" />}
                        </div>
                        <span className="font-mono-tabular">{formatWibDateTime(c.createdAt)}</span>
                      </div>
                      <p className="font-display font-semibold text-sm text-[var(--text-primary)]">
                        {c.studentName} ({c.studentClass}) — {c.topic}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{c.story}</p>
                    </button>
                  ))
                )}
              </div>

              <div className="lg:col-span-7">
                {activeCurhat ? (
                  <div className="maung-card p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                      <div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {activeCurhat.studentName} ({activeCurhat.studentClass}) ·{' '}
                          {activeCurhat.preference === 'tatap_muka' ? 'Tatap Muka' : 'Chat Daring'}
                        </p>
                        <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                          {activeCurhat.topic}
                        </h3>
                      </div>
                      <select
                        value={activeCurhat.status}
                        onChange={(e) => handleBkUpdateCurhatStatus(activeCurhat.id, e.target.value)}
                        className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold"
                      >
                        <option value="menunggu">Menunggu</option>
                        <option value="terjadwal">Terjadwal</option>
                        <option value="aktif">Dalam Pendampingan</option>
                        <option value="selesai">Selesai</option>
                      </select>
                    </div>

                    <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                      {activeCurhat.story}
                    </p>

                    {activeCurhat.appointment && (
                      <div className="p-3.5 rounded-xl bg-[var(--brand-soft)] text-xs text-[var(--brand-ink)] font-medium">
                        Jadwal Terkonfirmasi:{' '}
                        {formatSlotRange(
                          activeCurhat.appointment.slotStart,
                          activeCurhat.appointment.slotEnd
                        )}
                      </div>
                    )}

                    {activeCurhat.serviceRating && (
                      <div className="p-3.5 rounded-xl bg-[var(--accent-warm-soft)] text-xs text-[var(--text-primary)]">
                        Penilaian Siswa: <strong>{activeCurhat.serviceRating}/5 bintang</strong>
                        {activeCurhat.serviceReview ? ` — "${activeCurhat.serviceReview}"` : ''}
                      </div>
                    )}

                    <div className="space-y-2.5 max-h-60 overflow-y-auto p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                      {activeCurhat.messages.map((m) => (
                        <div key={m.id} className="text-xs space-y-0.5">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {m.senderName}{' '}
                            <span className="font-normal text-[var(--text-muted)] font-mono-tabular">
                              · {formatWibDateTime(m.createdAt)}
                            </span>
                          </span>
                          <p className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            {m.body}
                            {m.attachmentUrl && (
                              <a
                                href={m.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block mt-1 text-[var(--brand-ink)] underline"
                              >
                                {m.attachmentName}
                              </a>
                            )}
                          </p>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleBkReplyCurhat} className="flex gap-2">
                      <input
                        type="text"
                        value={bkReplyBody}
                        onChange={(e) => setBkReplyBody(e.target.value)}
                        placeholder="Balas curhat siswa..."
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                      />
                      <label className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] flex items-center justify-center cursor-pointer hover:bg-[var(--bg-muted)]">
                        <Paperclip className="w-4 h-4" />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={(e) => setBkReplyFile(e.target.files?.[0] || null)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="submit"
                        className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Kirim
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="maung-card p-8 text-sm text-[var(--text-muted)]">
                    Pilih curhat siswa di sebelah kiri untuk membaca dan membalas.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Slot Jadwal Konseling */}
          <section className="maung-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[var(--brand-primary)]" />
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Slot Jadwal Konseling BK
              </h2>
            </div>

            {user.role === 'operator' && (
              <p className="text-xs text-[var(--text-muted)]">
                Operator hanya melihat informasi slot dan nama siswa untuk keperluan penjadwalan,
                tanpa melihat isi cerita atau percakapan Jalur B.
              </p>
            )}

            {user.role === 'bk' && (
              <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <input
                  type="date"
                  value={newSlotDate}
                  onChange={(e) => setNewSlotDate(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
                />
                <input
                  type="time"
                  value={newSlotStart}
                  onChange={(e) => setNewSlotStart(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
                />
                <input
                  type="time"
                  value={newSlotEnd}
                  onChange={(e) => setNewSlotEnd(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
                />
                <select
                  value={newSlotMode}
                  onChange={(e) => setNewSlotMode(e.target.value as 'chat_daring' | 'tatap_muka')}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
                >
                  <option value="tatap_muka">Tatap Muka</option>
                  <option value="chat_daring">Chat Daring</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Slot</span>
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {slots.map((s) => (
                <div
                  key={s.id}
                  className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-[var(--text-primary)]">{s.bkName}</p>
                    <p className="font-mono-tabular text-[var(--text-secondary)]">
                      {formatSlotRange(s.slotStart, s.slotEnd)} ·{' '}
                      {s.mode === 'tatap_muka' ? 'Tatap Muka' : 'Chat Daring'}
                    </p>
                    <p className={s.isBooked ? 'text-[var(--brand-ink)] font-medium' : 'text-[var(--text-muted)]'}>
                      {s.isBooked
                        ? `Dipesan oleh ${s.studentName} (${s.studentClass})`
                        : 'Tersedia untuk dipilih siswa'}
                    </p>
                  </div>
                  {user.role === 'bk' && !s.isBooked && s.bkId === user.id && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSlot(s.id)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[var(--danger-text)] cursor-pointer"
                      aria-label="Hapus slot"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* STUDENT VERIFICATION TAB (OPERATOR / ADMIN) */}
      {activeTab === 'students' && ['operator', 'admin'].includes(user.role) && (
        <section className="maung-card overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[var(--brand-primary)]" />
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Verifikasi Akun Siswa Terdaftar
              </h2>
            </div>
            <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
              {students.length} akun terdaftar
            </span>
          </div>

          {students.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Belum ada pendaftaran akun siswa"
                message="Siswa yang mendaftar untuk layanan Curhat ke BK akan muncul di tabel ini untuk diverifikasi."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--bg-muted)] text-xs text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Nama Siswa</th>
                    <th className="px-5 py-3 font-semibold">Kelas</th>
                    <th className="px-5 py-3 font-semibold">NIS</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-[var(--bg-canvas)]/70">
                      <td className="px-5 py-3.5 font-semibold text-[var(--text-primary)]">
                        {st.fullName}
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-secondary)]">{st.className}</td>
                      <td className="px-5 py-3.5 font-mono-tabular text-xs text-[var(--text-muted)]">
                        {st.nis}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          label={st.verified ? 'Terverifikasi' : 'Menunggu Verifikasi'}
                          tone={st.verified ? 'sage' : 'amber'}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => verifyStudent(st.id, !st.verified)}
                          className={`min-h-[40px] px-4 rounded-[10px] text-xs font-semibold cursor-pointer transition-colors ${
                            st.verified
                              ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
                              : 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)]'
                          }`}
                        >
                          {st.verified ? 'Tangguhkan Akun' : 'Verifikasi Akun'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* AGGREGATE STATISTICS TAB (NO NAMES EVER SHOWN) */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="maung-card p-6 space-y-2">
            <div className="flex items-center gap-2 text-[var(--brand-ink)] font-semibold text-sm">
              <BarChart3 className="w-5 h-5 text-[var(--brand-primary)]" />
              <span>Statistik Agregat Layanan BK (Tanpa Identitas / Nama Pelapor / Terlapor)</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Menampilkan ringkasan angka penanganan laporan anonim (Jalur A) dan konseling pribadi
              (Jalur B) untuk evaluasi budaya sekolah aman dan nyaman.
            </p>
          </div>

          {!statsSummary ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SkeletonCard lines={1} />
              <SkeletonCard lines={1} />
              <SkeletonCard lines={1} />
              <SkeletonCard lines={1} />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="maung-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Total Laporan Anonim</p>
                  <p className="font-display text-3xl font-bold tabular-nums text-[var(--text-primary)] mt-1">
                    {statsSummary.totalReports}
                  </p>
                </div>
                <div className="maung-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Laporan Bertanda Darurat</p>
                  <p className="font-display text-3xl font-bold tabular-nums text-[var(--danger-text)] mt-1">
                    {statsSummary.emergencyReports}
                  </p>
                </div>
                <div className="maung-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Rata-rata Waktu Respons Awal</p>
                  <p className="font-display text-3xl font-bold tabular-nums text-[var(--brand-ink)] mt-1">
                    {statsSummary.avgResponseHours !== null ? `${statsSummary.avgResponseHours} jam` : '—'}
                  </p>
                </div>
                <div className="maung-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Tingkat Penyelesaian</p>
                  <p className="font-display text-3xl font-bold tabular-nums text-[var(--sage-text)] mt-1">
                    {statsSummary.completionRatePercent}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="maung-card p-5 space-y-3">
                  <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
                    Laporan per Kategori
                  </h2>
                  <div className="space-y-2.5">
                    {statsSummary.byCategory.map((row) => {
                      const pct =
                        statsSummary.totalReports > 0
                          ? Math.round((row.count / statsSummary.totalReports) * 100)
                          : 0;
                      return (
                        <div key={row.category} className="space-y-1 text-xs">
                          <div className="flex justify-between gap-2">
                            <span className="text-[var(--text-secondary)]">{row.category}</span>
                            <span className="font-mono-tabular font-semibold">{row.count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--brand-primary)] rounded-full"
                              style={{ width: `${Math.max(8, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="maung-card p-5 space-y-3">
                  <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
                    Laporan per Bulan
                  </h2>
                  <div className="space-y-2.5">
                    {statsSummary.byMonth.map((row) => {
                      const pct =
                        statsSummary.totalReports > 0
                          ? Math.round((row.count / statsSummary.totalReports) * 100)
                          : 0;
                      return (
                        <div key={row.month} className="space-y-1 text-xs">
                          <div className="flex justify-between gap-2">
                            <span className="font-mono-tabular text-[var(--text-secondary)]">{row.month}</span>
                            <span className="font-mono-tabular font-semibold">{row.count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--sage)] rounded-full"
                              style={{ width: `${Math.max(10, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="maung-card p-5 space-y-3">
                  <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
                    Status & Layanan Jalur B
                  </h2>
                  <ul className="space-y-1.5 text-xs">
                    {statsSummary.byStatus.map((row) => (
                      <li
                        key={row.status}
                        className="flex justify-between py-1 border-b border-[var(--border-subtle)] last:border-b-0"
                      >
                        <span className="text-[var(--text-secondary)]">
                          {STATUS_LABELS[row.status as ReportStatus] || row.status}
                        </span>
                        <span className="font-mono-tabular font-semibold">{row.count}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-3 border-t border-[var(--border-subtle)] text-xs space-y-1">
                    <p className="font-semibold text-[var(--text-primary)]">
                      Konseling Pribadi (Jalur B)
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      Total sesi: {statsSummary.curhatSummary.total} · Selesai:{' '}
                      {statsSummary.curhatSummary.completed}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      Rating layanan rata-rata:{' '}
                      {statsSummary.curhatSummary.avgServiceRating !== null
                        ? `${statsSummary.curhatSummary.avgServiceRating}/5 (${statsSummary.curhatSummary.ratedCount} ulasan)`
                        : 'Belum ada ulasan'}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ADMIN FEEDBACK TAB */}
      {activeTab === 'feedback' && user.role === 'admin' && (
        <div className="space-y-4">
          {feedbackTrends && (
            <div className="maung-card p-5 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Ringkasan Tren Kritik & Saran</p>
                <p className="font-display font-bold text-lg text-[var(--text-primary)]">
                  {feedbackTrends.total} masukan · Rating rata-rata {feedbackTrends.avgRating}/5
                </p>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">
                Masukan berstatus Direncanakan / Dikerjakan / Selesai tampil di Roadmap publik.
              </span>
            </div>
          )}
          {adminFeedback.length === 0 ? (
            <EmptyState
              title="Belum ada kritik & saran masuk"
              message="Masukan warga sekolah yang dikirim lewat halaman Kritik & Saran akan muncul di sini."
            />
          ) : (
            adminFeedback.map((fb) => (
              <AdminFeedbackRow key={fb.id} item={fb} onSave={updateFeedbackStatus} />
            ))
          )}
        </div>
      )}

      {/* ADMIN SETTINGS, TEMPLATES, 2FA POLICY & UU PDP RETENTION TAB */}
      {activeTab === 'settings' && user.role === 'admin' && settingsForm && (
        <form
          onSubmit={saveAdminSettings}
          className="maung-card p-6 space-y-6"
        >
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[var(--brand-primary)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Pengaturan Sekolah, Keamanan 2FA & Kebijakan Retensi (UU PDP)
            </h2>
          </div>

          {settingsMsg && (
            <p className="rounded-xl bg-[var(--sage-soft)] text-[var(--sage-text)] px-4 py-2.5 text-sm font-medium">
              {settingsMsg}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Jam Layanan BK</label>
              <input
                type="text"
                value={settingsForm.bkHours}
                onChange={(e) => setSettingsForm({ ...settingsForm, bkHours: e.target.value })}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Lokasi Ruang BK</label>
              <input
                type="text"
                value={settingsForm.bkRoom}
                onChange={(e) => setSettingsForm({ ...settingsForm, bkRoom: e.target.value })}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">
                Nomor WhatsApp BK (format 628xxx)
              </label>
              <input
                type="text"
                value={settingsForm.bkWhatsapp}
                onChange={(e) => setSettingsForm({ ...settingsForm, bkWhatsapp: e.target.value })}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-tabular"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Email BK Publik</label>
              <input
                type="email"
                value={settingsForm.bkEmail}
                onChange={(e) => setSettingsForm({ ...settingsForm, bkEmail: e.target.value })}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              />
            </div>
          </div>

          <div className="space-y-1 text-sm">
            <label className="text-xs font-semibold text-[var(--text-muted)]">
              Kata Kunci Mode Darurat (pisahkan dengan koma)
            </label>
            <textarea
              rows={2}
              value={settingsForm.emergencyKeywordsText}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, emergencyKeywordsText: e.target.value })
              }
              className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            />
          </div>

          <div className="space-y-1 text-sm">
            <label className="text-xs font-semibold text-[var(--text-muted)]">
              Template Balasan Empatik (satu baris per template)
            </label>
            <textarea
              rows={4}
              value={settingsForm.replyTemplatesText}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, replyTemplatesText: e.target.value })
              }
              className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            />
          </div>

          {/* Kebijakan 2FA & Retensi Data UU PDP */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 space-y-4">
            <h3 className="font-display font-semibold text-sm text-[var(--text-primary)]">
              Kebijakan Keamanan & Retensi Data (UU PDP)
            </h3>

            <label className="flex items-start gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.requireStaff2fa}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, requireStaff2fa: e.target.checked })
                }
                className="w-5 h-5 mt-0.5 accent-[var(--brand-primary)]"
              />
              <span className="text-[var(--text-secondary)]">
                Wajibkan Autentikasi Dua Langkah (2FA) saat Operator, Guru BK, dan Admin masuk.
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Arsipkan kasus selesai/ditutup setelah (hari)
                </label>
                <input
                  type="number"
                  min={7}
                  max={1825}
                  value={settingsForm.retentionArchiveDays}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      retentionArchiveDays: Number(e.target.value) || 180,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono-tabular"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Hapus permanen kasus lama setelah (hari)
                </label>
                <input
                  type="number"
                  min={30}
                  max={3650}
                  value={settingsForm.retentionDeleteDays}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      retentionDeleteDays: Number(e.target.value) || 365,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono-tabular"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
              <span className="text-[var(--text-secondary)]">
                Memenuhi syarat sekarang: {settingsForm.retentionPreview?.eligibleArchive || 0} siap
                diarsipkan · {settingsForm.retentionPreview?.eligibleDelete || 0} siap dihapus permanen.
              </span>
              <button
                type="button"
                onClick={runRetentionNow}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Jalankan Pembersihan Retensi
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[48px] px-6 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-semibold cursor-pointer transition-colors"
          >
            Simpan Pengaturan
          </button>
        </form>
      )}

      {/* AUDIT LOG TAB WITH FILTERS */}
      {activeTab === 'audit' && ['admin', 'bk'].includes(user.role) && (
        <div className="maung-card overflow-hidden">
          <div className="p-5 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[var(--brand-primary)]" />
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Catatan Audit Aktivitas Staf (Tidak Dapat Diedit)
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={auditRoleFilter}
                onChange={(e) => setAuditRoleFilter(e.target.value)}
                aria-label="Filter peran audit"
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
              >
                <option value="all">Semua Peran</option>
                <option value="operator">Operator</option>
                <option value="bk">Guru BK</option>
                <option value="admin">Admin</option>
              </select>
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                aria-label="Filter aksi audit"
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
              >
                <option value="all">Semua Aksi</option>
                <option value="VIEW_CASE">Buka Kasus</option>
                <option value="EXPORT_CASE_PDF">Ekspor PDF</option>
                <option value="FORWARD_TO_BK">Teruskan ke BK</option>
                <option value="UPDATE_STATUS">Ubah Status</option>
                <option value="REFER_CASE">Rujuk Kasus</option>
                <option value="RETENTION_CLEANUP">Retensi UU PDP</option>
                <option value="DELETE_CASE_PDP">Hapus UU PDP</option>
                <option value="LOGIN">Login</option>
                <option value="LOGIN_2FA">Login 2FA</option>
              </select>
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Cari aktor atau ringkasan..."
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
              />
              <button
                type="button"
                onClick={fetchAuditLogs}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer transition-colors"
              >
                Terapkan Filter
              </button>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Belum ada catatan audit cocok"
                message="Ubah filter peran atau kata kunci untuk melihat aktivitas staf yang tercatat."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-muted)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Waktu WIB</th>
                    <th className="px-4 py-3 font-semibold">Aktor</th>
                    <th className="px-4 py-3 font-semibold">Aksi</th>
                    <th className="px-4 py-3 font-semibold">Ringkasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-3 font-mono-tabular whitespace-nowrap">
                        {formatWibDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        {log.actorName} ({log.actorRole})
                      </td>
                      <td className="px-4 py-3 font-mono-tabular">{log.action}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
        </main>
      </div>
    </div>
  );
};

const AdminFeedbackRow: React.FC<{
  item: FeedbackItem;
  onSave: (id: string, status: string, publicReply: string, rejectReason?: string) => void;
}> = ({ item, onSave }) => {
  const [status, setStatus] = useState(item.status);
  const [reply, setReply] = useState(item.publicReply || '');
  const [rejectReason, setRejectReason] = useState(item.rejectReason || '');

  const badgeTone =
    item.status === 'selesai'
      ? 'sage'
      : item.status === 'ditolak'
      ? 'danger'
      : item.status === 'dikerjakan' || item.status === 'direncanakan'
      ? 'amber'
      : 'neutral';

  return (
    <div className="maung-card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={FEEDBACK_STATUS_LABELS[item.status] || item.status} tone={badgeTone} />
          <span>
            {FEEDBACK_TYPE_LABELS[item.type]} · {FEEDBACK_CATEGORY_LABELS[item.category]} · Rating{' '}
            {item.rating}/5 · Oleh {item.authorName}
            {item.authorContact ? ` (${item.authorContact})` : ''}
          </span>
        </div>
        <span className="font-mono-tabular">{formatWibDateTime(item.createdAt)}</span>
      </div>
      <p className="text-sm text-[var(--text-primary)]">{item.message}</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as FeedbackItem['status'])}
          className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
        >
          {Object.entries(FEEDBACK_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              Status: {v}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Tulis balasan publik..."
          className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
        />
        <button
          type="button"
          onClick={() => onSave(item.id, status, reply, rejectReason)}
          className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-semibold cursor-pointer transition-colors"
        >
          Simpan Pembaruan
        </button>
      </div>
      {status === 'ditolak' && (
        <input
          type="text"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Wajib isi alasan penolakan..."
          className="w-full min-h-[44px] px-3 rounded-xl border border-red-300 bg-[var(--bg-canvas)] text-xs"
        />
      )}
    </div>
  );
};
