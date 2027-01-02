import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage, type Language } from '../../i18n';
import { adminFetch, getAdminUser, isSuperAdminUser } from '../../lib/adminAuthClient';
import {
  dedupeAdminRequest,
  getAdminCache,
  invalidateAdminCache,
  setAdminCache,
} from '../../lib/adminDataCache';
import {
  buildDemoCodeWhatsAppMessage,
  buildValidatedWhatsAppUrl,
  validateDemoProductAccessUrl,
} from '../../lib/demoRequestWhatsApp';
import type {
  DemoAccessCodeRecord,
  DemoAccessCodeStatus,
  DemoAccessExtensionRecord,
  DemoAccessSessionRecord,
  DemoAccessStatus,
  DemoApprovalAuditEntry,
  DemoApprovalStatus,
  DemoLeadsAnalyticsSummary,
  DemoMarketingAssignmentHistoryEntry,
  DemoMarketingFollowUpNote,
  DemoMarketingStatus,
  DemoRegistrationRecord,
  LeadActivity,
  LeadNote,
  LeadStatus,
  QuickDemoCodeDisplayStatus,
} from '../../types';

interface DemoApprovalRequestsViewProps {
  onNavigate: (path: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onStatusChanged?: () => void;
}

type EnrichedApprovalRequest = DemoRegistrationRecord & {
  remainingMs: number;
  codeRemainingMs?: number;
  leadStatus: LeadStatus;
  notesCount: number;
  totalDemosAccessed: number;
  leadNotes: LeadNote[];
  leadActivities: LeadActivity[];
  activeQuickCode?: string;
  activeQuickCodeId?: string;
  activeQuickCodeCreatedAt?: string;
  activeQuickCodeExpiresAt?: string;
  activeQuickCodeStatus?: QuickDemoCodeDisplayStatus;
  resolvedDemoUrl?: string;
  resolvedApkUrl?: string;
  demoUrlConfigured?: boolean;
  demoUrlWarning?: string;
};

interface ApprovalListPayload {
  registrations: EnrichedApprovalRequest[];
  analytics: DemoLeadsAnalyticsSummary;
  filterOptions: {
    demos: Array<{ id: string; name: string; slug: string }>;
    categories: string[];
    services: string[];
    salesPics: string[];
  };
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

const APPROVALS_PAGE_SIZE = 25;
const APPROVALS_FETCH_TIMEOUT_MS = 20_000;

interface IssuedCodeHandoffPayload {
  requestId: string;
  fullName: string;
  businessName: string;
  demoName: string;
  whatsapp: string;
  accessCode: string;
  codeId?: string;
  codeExpiresAt?: string;
  whatsappMessage: string;
  whatsappUrl: string;
  whatsappError?: string;
  demoAccessUrl?: string;
  manualWhatsAppNotice: string;
  isRegenerated: boolean;
}

interface AccessHistoryPayload {
  requestId: string;
  codes: Array<Omit<DemoAccessCodeRecord, 'codeHash' | 'codeSalt'>>;
  sessions: DemoAccessSessionRecord[];
  approvalHistory: DemoApprovalAuditEntry[];
  extensions: DemoAccessExtensionRecord[];
  marketingAssignmentHistory?: DemoMarketingAssignmentHistoryEntry[];
  marketingFollowUpNotes?: DemoMarketingFollowUpNote[];
}

interface MarketingStaffOption {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'inactive';
}

interface MarketingWorkloadItem {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'inactive';
  totalAssigned: number;
  needsFollowUp: number;
  contacted: number;
  waitingAdminConfirmation: number;
  approved: number;
}

interface MarketingDemoConfig {
  whatsappMode: string;
  sharedInboxConfigured: boolean;
  incomingWebhookConfigured: boolean;
  officialCompanyPhone?: string;
  notice?: string;
}

const MARKETING_STATUS_OPTIONS: DemoMarketingStatus[] = [
  'Baru Masuk',
  'Belum Ditugaskan',
  'Sudah Ditugaskan',
  'Sedang Follow-up',
  'Menunggu Konfirmasi Admin',
  'Demo Disetujui',
  'Tidak Lanjut',
];

const MARKETING_STATUS_BADGE_MAP: Record<DemoMarketingStatus, string> = {
  'Baru Masuk': 'bg-sky-50 text-sky-800 border-sky-200',
  'Belum Ditugaskan': 'bg-amber-50 text-amber-800 border-amber-300',
  'Sudah Ditugaskan': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Sedang Follow-up': 'bg-blue-50 text-[#2F70F2] border-blue-200',
  'Menunggu Konfirmasi Admin': 'bg-purple-50 text-purple-800 border-purple-200',
  'Demo Disetujui': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Tidak Lanjut': 'bg-slate-100 text-slate-600 border-slate-300',
};

type FilterTabId =
  | 'all'
  | 'Pending Approval'
  | 'Awaiting Redemption'
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Approved'
  | 'Rejected';

const APPROVAL_BADGE_MAP: Record<DemoApprovalStatus, string> = {
  'Pending Approval': 'bg-amber-50 text-amber-800 border-amber-300',
  'Under Review': 'bg-sky-50 text-sky-800 border-sky-300',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const ACCESS_BADGE_MAP: Record<DemoAccessStatus, string> = {
  'Not Granted': 'bg-slate-100 text-slate-600 border-slate-200',
  'Awaiting Redemption': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Extended: 'bg-blue-50 text-[#2F70F2] border-blue-200',
  'Expiring Soon': 'bg-amber-50 text-amber-800 border-amber-300',
  Expired: 'bg-red-50 text-red-700 border-red-200',
  Revoked: 'bg-slate-200 text-slate-700 border-slate-300',
};

const CODE_STATUS_BADGE_MAP: Record<DemoAccessCodeStatus, string> = {
  'Not Issued': 'bg-slate-100 text-slate-600 border-slate-200',
  Active: 'bg-blue-50 text-[#2F70F2] border-blue-200',
  Redeemed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Expired: 'bg-amber-50 text-amber-800 border-amber-300',
  Revoked: 'bg-rose-50 text-rose-700 border-rose-200',
  Replaced: 'bg-slate-100 text-slate-500 border-slate-200',
};

function formatWib(isoUtc?: string, lang: Language = 'id'): string {
  if (!isoUtc) return '-';
  try {
    return (
      new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(isoUtc)) + ' WIB'
    );
  } catch {
    return isoUtc;
  }
}

function formatRemainingShort(
  ms: number,
  accessStatus: DemoAccessStatus,
  lang: Language = 'id'
): string {
  const isEn = lang === 'en';
  if (accessStatus === 'Not Granted') return isEn ? 'Not Granted' : 'Belum Diberikan';
  if (accessStatus === 'Awaiting Redemption')
    return isEn ? 'Awaiting Code Activation' : 'Menunggu Aktivasi Kode';
  if (accessStatus === 'Revoked') return isEn ? 'Revoked' : 'Dicabut';
  if (accessStatus === 'Expired' || ms <= 0) return isEn ? 'Expired' : 'Kedaluwarsa';
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return isEn ? `${days}d ${hours}h left` : `${days}h ${hours}j tersisa`;
  if (hours > 0) return isEn ? `${hours}h ${mins}m left` : `${hours}j ${mins}m tersisa`;
  return isEn ? `${Math.max(1, mins)}m left` : `${Math.max(1, mins)}m tersisa`;
}

function buildFollowUpWhatsAppHref(
  reqItem: EnrichedApprovalRequest,
  lang: Language = 'id'
): string {
  const isEn = lang === 'en';
  const demoLabel = (reqItem.demoName || '').trim();
  const fullName = (reqItem.fullName || '').trim();

  let text = isEn
    ? `Hello ${fullName}, thank you for requesting access to the "${demoLabel}" demo at Smart Tech Digital Indonesia (ID: ${reqItem.id}). Our team is currently reviewing your request.`
    : `Halo ${fullName}, terima kasih telah mengajukan akses demo produk *${demoLabel}* di Smart Tech Digital Indonesia (ID: ${reqItem.id}). Tim kami sedang meninjau pengajuan Anda.`;
  if (reqItem.accessStatus === 'Expiring Soon') {
    text = isEn
      ? `Hello ${fullName}, your access to the "${demoLabel}" demo will expire in less than 24 hours. Does this demo fit ${reqItem.businessName}'s business needs? Our Smart Tech team is ready to discuss features or prepare a quotation.`
      : `Halo ${fullName}, masa penggunaan demo produk *${demoLabel}* Anda akan segera berakhir dalam waktu kurang dari 24 jam. Apakah demo tersebut sudah sesuai dengan kebutuhan bisnis ${reqItem.businessName}? Tim Smart Tech siap membantu diskusi fitur atau penawaran.`;
  } else if (reqItem.accessStatus === 'Expired') {
    text = isEn
      ? `Hello ${fullName}, your access period for the "${demoLabel}" demo (${reqItem.id}) has ended. We would like to follow up and see if you are interested in moving forward with this project with Smart Tech Digital Indonesia.`
      : `Halo ${fullName}, masa penggunaan demo produk *${demoLabel}* (${reqItem.id}) telah berakhir. Kami ingin menindaklanjuti apakah Anda tertarik melanjutkan pengembangan proyek ini bersama Smart Tech Digital Indonesia?`;
  } else if (reqItem.accessStatus === 'Awaiting Redemption') {
    text = isEn
      ? `Hello ${fullName}, we are following up on your "${demoLabel}" (${reqItem.id}) demo request at Smart Tech Digital Indonesia. Please let us know if you need any assistance.`
      : `Halo ${fullName}, kami ingin menindaklanjuti permintaan demo produk *${demoLabel}* (${reqItem.id}) di Smart Tech Digital Indonesia. Silakan beri tahu kami jika ada hal yang perlu dibantu.`;
  } else if (reqItem.approvalStatus === 'Rejected') {
    text = isEn
      ? `Hello ${fullName}, thank you for your interest in Smart Tech Digital Indonesia. At this time, we are unable to approve your demo access request for "${demoLabel}" (${reqItem.id}). Please reach out to our team if you would like to discuss further.`
      : `Halo ${fullName}, terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo produk *${demoLabel}* (${reqItem.id}) belum dapat kami setujui. Silakan hubungi tim kami jika ingin berdiskusi lebih lanjut.`;
  }

  const result = buildValidatedWhatsAppUrl({
    whatsapp: reqItem.whatsapp,
    fullName,
    demoCategoryLabel: demoLabel,
    message: text,
    requireCategory: true,
  });
  return result.valid ? result.waUrl : '';
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export const DemoApprovalRequestsView: React.FC<DemoApprovalRequestsViewProps> = ({
  onNavigate,
  showToast,
  onStatusChanged,
}) => {
  const { lang, bi, translateStatus } = useLanguage();
  // Keep latest callbacks in refs so inline parent showToast / unmemoized bi
  // never recreate fetchApprovals and trigger abort/refetch loops on polling re-renders.
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const biRef = useRef(bi);
  biRef.current = bi;

  const [data, setData] = useState<ApprovalListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTabId>('all');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('search') || '';
    } catch {
      return '';
    }
  });
  const [debouncedSearch, setDebouncedSearch] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('search') || '';
    } catch {
      return '';
    }
  });
  const approvalsAbortRef = useRef<AbortController | null>(null);
  const approvalsRequestSeqRef = useRef(0);
  const marketingOverviewLoadedRef = useRef(false);
  const [justGeneratedCodeReqId, setJustGeneratedCodeReqId] = useState<string | null>(null);
  const [copiedQuickCode, setCopiedQuickCode] = useState(false);

  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, search.trim() ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  const isQuickCodeExpired = (item: EnrichedApprovalRequest): boolean => {
    if (!item.activeQuickCode) return false;
    if (item.activeQuickCodeStatus === 'EXPIRED' || item.activeQuickCodeStatus === 'REVOKED') {
      return true;
    }
    if (item.activeQuickCodeExpiresAt) {
      const expMs = Date.parse(item.activeQuickCodeExpiresAt);
      if (Number.isFinite(expMs) && Date.now() > expMs) return true;
    }
    return false;
  };

  const hasActiveQuickCode = (item: EnrichedApprovalRequest): boolean => {
    if (!item.activeQuickCode) return false;
    return (
      !isQuickCodeExpired(item) &&
      item.activeQuickCodeStatus !== 'REVOKED' &&
      item.activeQuickCodeStatus !== 'USED'
    );
  };

  const canResetToPending = (item: EnrichedApprovalRequest): boolean => {
    if (!isSuperAdmin) return false;
    return (
      item.approvalStatus === 'Approved' ||
      item.accessStatus !== 'Not Granted' ||
      item.activeQuickCodeStatus === 'ACTIVE' ||
      item.codeStatus === 'Active' ||
      item.codeStatus === 'Redeemed'
    );
  };

  const hasActualCustomerAccess = (item: EnrichedApprovalRequest): boolean =>
    Boolean(item.firstAccessedAt || item.codeRedeemedAt || (item.totalAccessCount || 0) > 0);

  const getUnifiedStatusBadge = (
    item: EnrichedApprovalRequest
  ): { label: string; className: string } => {
    if (item.approvalStatus === 'Rejected') {
      return {
        label: bi('Ditolak', 'Rejected'),
        className: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    }
    if (item.activeQuickCode) {
      if (item.activeQuickCodeStatus === 'REVOKED') {
        return {
          label: bi('Kode Dicabut', 'Code Revoked'),
          className: 'bg-slate-200 text-slate-700 border-slate-300',
        };
      }
      if (isQuickCodeExpired(item)) {
        return {
          label: bi('Kedaluwarsa', 'Expired'),
          className: 'bg-red-50 text-red-700 border-red-200',
        };
      }
      if (
        hasActualCustomerAccess(item) &&
        (item.accessStatus === 'Active' ||
          item.accessStatus === 'Extended' ||
          item.accessStatus === 'Expiring Soon')
      ) {
        return {
          label: bi('Demo Sedang Digunakan', 'Demo In Use'),
          className: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        };
      }
      return {
        label: bi('Disetujui — Kode Demo Terbit', 'Approved — Code Issued'),
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    }
    if (item.accessStatus === 'Expired' || item.codeStatus === 'Expired') {
      return {
        label: bi('Kedaluwarsa', 'Expired'),
        className: 'bg-red-50 text-red-700 border-red-200',
      };
    }
    if (item.approvalStatus === 'Approved') {
      if (
        hasActualCustomerAccess(item) &&
        (item.accessStatus === 'Active' ||
          item.accessStatus === 'Extended' ||
          item.accessStatus === 'Expiring Soon')
      ) {
        return {
          label: bi('Demo Sedang Digunakan', 'Demo In Use'),
          className: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        };
      }
      return {
        label: bi('Disetujui — Kode Demo Terbit', 'Approved — Code Issued'),
        className: 'bg-blue-50 text-[#2F70F2] border-blue-200',
      };
    }
    return {
      label: bi('Menunggu Persetujuan', 'Pending Approval'),
      className: 'bg-amber-50 text-amber-800 border-amber-300',
    };
  };

  const buildQuickCodeWhatsAppInfo = (
    item: EnrichedApprovalRequest
  ): { message: string; waUrl: string; error?: string; blocked: boolean } => {
    if (!item.activeQuickCode) {
      return {
        message: '',
        waUrl: '',
        error: bi('Kode demo belum diterbitkan.', 'Demo code has not been issued yet.'),
        blocked: true,
      };
    }
    if (isQuickCodeExpired(item)) {
      return {
        message: '',
        waUrl: '',
        error: bi(
          'Kode demo sudah kedaluwarsa atau dicabut. Terbitkan kode baru sebelum mengirim melalui WhatsApp.',
          'Demo code is expired or revoked. Generate a new code before sending via WhatsApp.'
        ),
        blocked: true,
      };
    }
    try {
      const categoryLabel = String(item.demoName || '').trim();
      const urlCheck = validateDemoProductAccessUrl(item.resolvedDemoUrl);
      if (!urlCheck.valid) {
        return {
          message: '',
          waUrl: '',
          error:
            item.demoUrlWarning ||
            urlCheck.error ||
            bi(
              'URL demo produk belum dikonfigurasi di database. Pesan WhatsApp tidak dibuat agar tidak mengirim tautan yang salah.',
              'The product demo URL is not configured in the database. WhatsApp message was blocked to avoid sending a wrong link.'
            ),
          blocked: true,
        };
      }
      const message = buildDemoCodeWhatsAppMessage({
        fullName: item.fullName,
        demoCategoryLabel: categoryLabel,
        accessCode: item.activeQuickCode,
        demoUrl: urlCheck.url,
        apkUrl: item.resolvedApkUrl,
        lang,
      });
      const waRes = buildValidatedWhatsAppUrl({
        whatsapp: item.whatsapp,
        fullName: item.fullName,
        demoCategoryLabel: categoryLabel,
        message,
        requireCategory: true,
      });
      if (!waRes.valid) {
        return { message, waUrl: '', error: waRes.error, blocked: true };
      }
      return { message, waUrl: waRes.waUrl, blocked: false };
    } catch (err: any) {
      return {
        message: '',
        waUrl: '',
        error:
          err?.message ||
          bi('Gagal membangun pesan WhatsApp kode demo.', 'Failed to build WhatsApp message.'),
        blocked: true,
      };
    }
  };

  const getApprovalLabel = (status: DemoApprovalStatus) => {
    switch (status) {
      case 'Pending Approval':
        return bi('Menunggu Persetujuan', 'Pending Approval');
      case 'Under Review':
        return bi('Sedang Ditinjau', 'Under Review');
      case 'Approved':
        return bi('Disetujui — Kode Demo Terbit', 'Approved — Code Issued');
      case 'Rejected':
        return bi('Ditolak', 'Rejected');
      default:
        return translateStatus(status);
    }
  };

  const getCodeStatusLabel = (status: DemoAccessCodeStatus) => {
    switch (status) {
      case 'Not Issued':
        return bi('Belum Diterbitkan', 'Not Issued');
      case 'Active':
        return bi('Aktif', 'Active');
      case 'Redeemed':
        return bi('Sudah Diaktifkan', 'Redeemed');
      case 'Expired':
        return bi('Kedaluwarsa', 'Expired');
      case 'Revoked':
        return bi('Dicabut', 'Revoked');
      case 'Replaced':
        return bi('Diganti', 'Replaced');
      default:
        return translateStatus(status);
    }
  };

  const getAccessStatusLabel = (status: DemoAccessStatus) => {
    switch (status) {
      case 'Not Granted':
        return bi('Belum Diberikan', 'Not Granted');
      case 'Awaiting Redemption':
        return bi('Menunggu Customer Mengakses', 'Awaiting Customer Access');
      case 'Active':
        return bi('Demo Sedang Digunakan', 'Demo In Use');
      case 'Extended':
        return bi('Diperpanjang', 'Extended');
      case 'Expiring Soon':
        return bi('Segera Berakhir', 'Expiring Soon');
      case 'Expired':
        return bi('Kedaluwarsa', 'Expired');
      case 'Revoked':
        return bi('Dicabut', 'Revoked');
      default:
        return translateStatus(status);
    }
  };

  // Selected request for Detail Modal + Access History
  const [selectedRequest, setSelectedRequest] = useState<EnrichedApprovalRequest | null>(null);
  const [accessHistory, setAccessHistory] = useState<AccessHistoryPayload | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Action Modals
  const [confirmApproveTarget, setConfirmApproveTarget] = useState<EnrichedApprovalRequest | null>(null);
  const [approveNote, setApproveNote] = useState('');
  const [approveCodeExpHours, setApproveCodeExpHours] = useState(0);

  const [regenTarget, setRegenTarget] = useState<EnrichedApprovalRequest | null>(null);
  const [regenCodeExpHours, setRegenCodeExpHours] = useState(0);
  const [regenNote, setRegenNote] = useState('');

  // One-Time Code Reveal & WhatsApp Handoff Modal
  const [issuedCodeModal, setIssuedCodeModal] = useState<IssuedCodeHandoffPayload | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedWaMsg, setCopiedWaMsg] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<EnrichedApprovalRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [resetPendingTarget, setResetPendingTarget] = useState<EnrichedApprovalRequest | null>(null);
  const [resetPendingReason, setResetPendingReason] = useState('');
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [extendHours, setExtendHours] = useState(168);
  const [extendReason, setExtendReason] = useState('');
  const [revokeReason, setRevokeReason] = useState('');
  const [showExtendBox, setShowExtendBox] = useState(false);
  const [showRevokeBox, setShowRevokeBox] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const currentAdminUser = getAdminUser();
  const isSuperAdmin = isSuperAdminUser(currentAdminUser);
  // Scope every in-memory cache entry by role and user so MARKETING and SUPER_ADMIN never share payloads.
  const cacheScope = `${currentAdminUser?.role || 'anon'}:${currentAdminUser?.userId || currentAdminUser?.email || 'anon'}`;

  const [marketingStatusFilter, setMarketingStatusFilter] = useState<string>('all');
  const [marketingStaffList, setMarketingStaffList] = useState<MarketingStaffOption[]>([]);
  const [marketingWorkload, setMarketingWorkload] = useState<MarketingWorkloadItem[]>([]);
  const [marketingConfig, setMarketingConfig] = useState<MarketingDemoConfig | null>(null);
  const [assignMarketingSelection, setAssignMarketingSelection] = useState('');
  const [assignMarketingNote, setAssignMarketingNote] = useState('');
  const [assignMarketingBusy, setAssignMarketingBusy] = useState(false);

  const fetchMarketingOverview = useCallback(
    async (opts?: { forceSummary?: boolean }) => {
      if (!isSuperAdmin) return;
      const staffKey = `marketing-demo:${cacheScope}:staff`;
      const summaryKey = `marketing-demo:${cacheScope}:summary`;
      const cfgKey = `marketing-demo:${cacheScope}:config`;

      const cachedStaff = getAdminCache<MarketingStaffOption[]>(staffKey);
      const cachedSummary = getAdminCache<MarketingWorkloadItem[]>(summaryKey);
      const cachedCfg = getAdminCache<MarketingDemoConfig>(cfgKey);

      if (cachedStaff) setMarketingStaffList(cachedStaff.value);
      if (cachedSummary && !opts?.forceSummary) setMarketingWorkload(cachedSummary.value);
      if (cachedCfg) setMarketingConfig(cachedCfg.value);

      const tasks: Promise<void>[] = [];

      if (!cachedStaff || !cachedStaff.isFresh) {
        tasks.push(
          dedupeAdminRequest(staffKey, async () => {
            const staffRes = await adminFetch('/api/admin/marketing-demo/staff');
            if (staffRes.ok) {
              const j = await staffRes.json();
              if (j?.success && Array.isArray(j.data)) {
                setAdminCache(staffKey, j.data, 60_000);
                setMarketingStaffList(j.data);
              }
            }
          })
        );
      }

      if (!cachedSummary || !cachedSummary.isFresh || opts?.forceSummary) {
        tasks.push(
          dedupeAdminRequest(`${summaryKey}${opts?.forceSummary ? ':force' : ''}`, async () => {
            const summaryRes = await adminFetch('/api/admin/marketing-demo/summary');
            if (summaryRes.ok) {
              const j = await summaryRes.json();
              if (j?.success && Array.isArray(j.data?.teamWorkload)) {
                setAdminCache(summaryKey, j.data.teamWorkload, 20_000);
                setMarketingWorkload(j.data.teamWorkload);
              }
            }
          })
        );
      }

      if (!cachedCfg || !cachedCfg.isFresh) {
        tasks.push(
          dedupeAdminRequest(cfgKey, async () => {
            const cfgRes = await adminFetch('/api/admin/marketing-demo/config');
            if (cfgRes.ok) {
              const j = await cfgRes.json();
              if (j?.success && j.data) {
                setAdminCache(cfgKey, j.data, 300_000);
                setMarketingConfig(j.data);
              }
            }
          })
        );
      }

      if (tasks.length === 0) return;
      try {
        await Promise.all(tasks);
      } catch {
        // Non-blocking overview fetch
      }
    },
    [isSuperAdmin, cacheScope]
  );

  const fetchApprovals = useCallback(
    async (opts?: { force?: boolean; refresh?: boolean }) => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(APPROVALS_PAGE_SIZE));
      params.set('compact', '1');
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (marketingStatusFilter !== 'all') {
        params.set('marketingStatus', marketingStatusFilter);
      }
      if (
        activeTab === 'Pending Approval' ||
        activeTab === 'Approved' ||
        activeTab === 'Rejected'
      ) {
        params.set('approvalStatus', activeTab);
      } else if (
        activeTab === 'Awaiting Redemption' ||
        activeTab === 'Active' ||
        activeTab === 'Expiring Soon' ||
        activeTab === 'Expired'
      ) {
        params.set('accessStatus', activeTab);
      }

      const qs = params.toString();
      const cacheKey = `demo-approvals:${cacheScope}:${qs}`;
      const cached = getAdminCache<ApprovalListPayload>(cacheKey);
      if (cached && !opts?.force) {
        setData(cached.value);
        setLoadError(null);
        if (cached.isFresh) {
          setLoading(false);
          if (!marketingOverviewLoadedRef.current) {
            marketingOverviewLoadedRef.current = true;
            void fetchMarketingOverview();
          }
          return;
        }
      } else if (!cached) {
        setLoading(true);
        setLoadError(null);
      }

      if (approvalsAbortRef.current) {
        approvalsAbortRef.current.abort();
      }
      const controller = new AbortController();
      approvalsAbortRef.current = controller;
      const reqSeq = ++approvalsRequestSeqRef.current;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, APPROVALS_FETCH_TIMEOUT_MS);

      const fetchQs = opts?.refresh ? `${qs}&refresh=1` : qs;

      try {
        const res = await adminFetch(`/api/admin/demo-approvals?${fetchQs}`, {
          signal: controller.signal,
        });
        let json: any = null;
        try {
          json = await res.json();
        } catch {
          json = null;
        }
        if (reqSeq !== approvalsRequestSeqRef.current) return;
        if (res.ok && json?.success && json?.data) {
          setData(json.data);
          setLoadError(null);
          setAdminCache<ApprovalListPayload>(cacheKey, json.data, 20_000);
          setSelectedRequest((prev) => {
            if (!prev) return prev;
            const updatedSel = (json.data.registrations || []).find(
              (r: EnrichedApprovalRequest) => r.id === prev.id
            );
            return updatedSel || prev;
          });
        } else {
          const errMsg =
            json?.error ||
            biRef.current('Gagal memuat daftar pengajuan demo.', 'Failed to load demo requests.');
          if (!cached) setLoadError(errMsg);
          showToastRef.current(errMsg, 'error');
        }
      } catch (err: any) {
        if (reqSeq !== approvalsRequestSeqRef.current) return;
        if (timedOut) {
          const timeoutMsg = biRef.current(
            'Waktu muat habis. Server membutuhkan waktu terlalu lama merespons.',
            'Request timed out. The server took too long to respond.'
          );
          if (!cached) setLoadError(timeoutMsg);
          showToastRef.current(timeoutMsg, 'error');
          return;
        }
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        const netMsg = biRef.current(
          'Gagal terhubung ke server untuk memuat pengajuan demo.',
          'Failed to connect to the server while loading demo requests.'
        );
        if (!cached) setLoadError(netMsg);
        showToastRef.current(netMsg, 'error');
      } finally {
        window.clearTimeout(timeoutId);
        if (reqSeq === approvalsRequestSeqRef.current) {
          setLoading(false);
          if (!marketingOverviewLoadedRef.current) {
            marketingOverviewLoadedRef.current = true;
            void fetchMarketingOverview();
          }
        }
      }
    },
    [activeTab, debouncedSearch, marketingStatusFilter, page, cacheScope, fetchMarketingOverview]
  );

  const fetchAccessHistory = useCallback(async (requestId: string) => {
    setHistoryLoading(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(requestId)}/history`
      );
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setAccessHistory(json.data);
      } else {
        setAccessHistory(null);
      }
    } catch {
      setAccessHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchApprovals();
    return () => {
      if (approvalsAbortRef.current) {
        approvalsAbortRef.current.abort();
      }
    };
  }, [fetchApprovals]);

  useEffect(() => {
    if (selectedRequest?.id) {
      setAssignMarketingSelection(selectedRequest.assignedMarketingId || '');
      setAssignMarketingNote('');
      fetchAccessHistory(selectedRequest.id);
    } else {
      setAccessHistory(null);
    }
  }, [selectedRequest?.id, selectedRequest?.assignedMarketingId, fetchAccessHistory]);

  const handleAssignMarketing = async (requestId: string) => {
    if (!assignMarketingSelection || assignMarketingBusy) return;
    setAssignMarketingBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(requestId)}/assign-marketing`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            marketingUserId: assignMarketingSelection,
            note: assignMarketingNote.trim() || undefined,
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(
            'Marketing penanggung jawab berhasil ditetapkan.',
            'Marketing PIC successfully assigned.'
          ),
          'success'
        );
        setAssignMarketingNote('');
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('marketing-demo:');
        invalidateAdminCache('dashboard:summary');
        await Promise.all([
          fetchApprovals({ force: true, refresh: true }),
          fetchMarketingOverview({ forceSummary: true }),
          fetchAccessHistory(requestId),
        ]);
      } else {
        showToast(
          json.error ||
            bi('Gagal menetapkan marketing penanggung jawab.', 'Failed to assign marketing PIC.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal terhubung ke server.', 'Failed to connect to server.'), 'error');
    } finally {
      setAssignMarketingBusy(false);
    }
  };

  const handleMarkUnderReview = async (reqItem: EnrichedApprovalRequest) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(reqItem.id)}/review`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' } }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(
            `${reqItem.id} ditandai Sedang Ditinjau.`,
            `${reqItem.id} marked as Under Review.`
          ),
          'info'
        );
        if (onStatusChanged) onStatusChanged();
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        if (selectedRequest?.id === reqItem.id) await fetchAccessHistory(reqItem.id);
      } else {
        showToast(
          json.error || bi('Gagal memperbarui status tinjauan.', 'Failed to update review status.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmAndGenerateCode = async (reqItem: EnrichedApprovalRequest) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(reqItem.id)}/confirm-and-generate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );
      const json = await res.json();
      if (res.ok && json.success && json.code) {
        const updatedRecord: EnrichedApprovalRequest = {
          ...reqItem,
          ...(json.data || {}),
          activeQuickCode: json.code,
          activeQuickCodeId: json.codeId,
          activeQuickCodeCreatedAt: json.createdAt,
          activeQuickCodeExpiresAt: json.expiresAt,
          activeQuickCodeStatus: json.codeStatus || 'ACTIVE',
        };
        setSelectedRequest(updatedRecord);
        setJustGeneratedCodeReqId(json.alreadyActive ? null : reqItem.id);
        setCopiedQuickCode(false);
        setShowExtendBox(false);
        setShowRevokeBox(false);
        showToast(
          json.alreadyActive
            ? bi(
                `Kode demo aktif ${json.code} masih berlaku dan ditampilkan kembali (tanpa duplikat).`,
                `Active demo code ${json.code} is still valid and shown again (no duplicate created).`
              )
            : bi(
                `Kode Demo Berhasil Dibuat: ${json.code} (berlaku 7 hari).`,
                `Demo Code Successfully Created: ${json.code} (valid 7 days).`
              ),
          'success'
        );
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache(`marketing-demo:${cacheScope}:summary`);
        invalidateAdminCache('dashboard:summary');
        if (onStatusChanged) onStatusChanged();
        await Promise.all([
          fetchApprovals({ force: true, refresh: true }),
          fetchMarketingOverview({ forceSummary: true }),
          fetchAccessHistory(reqItem.id),
        ]);
      } else {
        showToast(
          json.error ||
            bi(
              'Gagal membuat kode demo. Status permintaan tidak diubah.',
              'Failed to generate demo code. Request status was not changed.'
            ),
          'error'
        );
      }
    } catch {
      showToast(
        bi(
          'Gagal terhubung ke server saat membuat kode demo. Status permintaan tidak diubah.',
          'Failed to connect to the server while generating the demo code.'
        ),
        'error'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleApproveSubmit = async () => {
    if (!confirmApproveTarget || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(confirmApproveTarget.id)}/approve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            note: approveNote.trim() || undefined,
            codeExpirationHours: approveCodeExpHours,
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success && json.accessCode) {
        const target = confirmApproveTarget;
        setConfirmApproveTarget(null);
        setApproveNote('');
        setCopiedCode(false);
        setCopiedWaMsg(false);
        setIssuedCodeModal({
          requestId: target.id,
          fullName: target.fullName,
          businessName: target.businessName,
          demoName: target.demoName,
          whatsapp: target.whatsapp,
          accessCode: json.accessCode,
          codeId: json.codeRecord?.id,
          codeExpiresAt: json.codeRecord?.expiresAt,
          whatsappMessage: json.whatsappMessage || '',
          whatsappUrl: json.whatsappUrl || '',
          whatsappError: json.whatsappError,
          demoAccessUrl: json.demoAccessUrl || '',
          manualWhatsAppNotice:
            json.manualWhatsAppNotice ||
            bi(
              'Kode akses hanya ditampilkan satu kali demi keamanan. Salin atau klik Buka WhatsApp untuk mengirimkannya.',
              'This access code is displayed only once for security. Copy it or click Open WhatsApp to send it.'
            ),
          isRegenerated: false,
        });
        showToast(
          bi(
            `Pengajuan ${target.id} disetujui & kode akses unik berhasil diterbitkan.`,
            `Request ${target.id} approved & unique access code issued.`
          ),
          'success'
        );
        if (onStatusChanged) onStatusChanged();
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        if (selectedRequest?.id === target.id) await fetchAccessHistory(target.id);
      } else {
        showToast(
          json.error || bi('Gagal menyetujui pengajuan demo.', 'Failed to approve demo request.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRegenerateSubmit = async () => {
    if (!regenTarget || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(regenTarget.id)}/regenerate-code`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            codeExpirationHours: regenCodeExpHours,
            note: regenNote.trim() || undefined,
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success && json.accessCode) {
        const target = regenTarget;
        setRegenTarget(null);
        setRegenNote('');
        setCopiedCode(false);
        setCopiedWaMsg(false);
        setIssuedCodeModal({
          requestId: target.id,
          fullName: target.fullName,
          businessName: target.businessName,
          demoName: target.demoName,
          whatsapp: target.whatsapp,
          accessCode: json.accessCode,
          codeId: json.codeRecord?.id,
          codeExpiresAt: json.codeRecord?.expiresAt,
          whatsappMessage: json.whatsappMessage || '',
          whatsappUrl: json.whatsappUrl || '',
          whatsappError: json.whatsappError,
          demoAccessUrl: json.demoAccessUrl || '',
          manualWhatsAppNotice:
            json.manualWhatsAppNotice ||
            bi(
              'Kode baru hanya ditampilkan satu kali demi keamanan. Kode lama yang belum dipakai otomatis dibatalkan.',
              'The new code is displayed only once for security. Any unused previous codes are automatically revoked.'
            ),
          isRegenerated: true,
        });
        showToast(
          bi(
            `Kode akses baru untuk ${target.id} berhasil diterbitkan.`,
            `A new access code for ${target.id} has been issued.`
          ),
          'success'
        );
        if (onStatusChanged) onStatusChanged();
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        if (selectedRequest?.id === target.id) await fetchAccessHistory(target.id);
      } else {
        showToast(
          json.error ||
            bi('Gagal menerbitkan kode akses baru.', 'Failed to generate a new access code.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || actionBusy) return;
    if (rejectReason.trim().length < 5) {
      showToast(
        bi(
          'Alasan penolakan wajib diisi minimal 5 karakter.',
          'Rejection reason must be at least 5 characters.'
        ),
        'error'
      );
      return;
    }
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(rejectTarget.id)}/reject`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: rejectReason.trim() }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(
            `Pengajuan ${rejectTarget.id} telah ditolak dan tercatat di log audit.`,
            `Request ${rejectTarget.id} has been rejected and recorded in the audit log.`
          ),
          'info'
        );
        const rid = rejectTarget.id;
        setRejectTarget(null);
        setRejectReason('');
        if (onStatusChanged) onStatusChanged();
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        if (selectedRequest?.id === rid) await fetchAccessHistory(rid);
      } else {
        showToast(
          json.error || bi('Gagal menolak pengajuan demo.', 'Failed to reject demo request.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResetToPendingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPendingTarget || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(resetPendingTarget.id)}/reset-to-pending`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: resetPendingReason.trim() || undefined }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        const revokedCodeCount =
          (Array.isArray(json.revokedOwnerCodes) ? json.revokedOwnerCodes.length : 0) +
          (Array.isArray(json.revokedAccessCodeIds) ? json.revokedAccessCodeIds.length : 0);
        const revokedSessCount = Array.isArray(json.revokedSessionIds)
          ? json.revokedSessionIds.length
          : 0;
        showToast(
          bi(
            `Permohonan ${resetPendingTarget.fullName} dikembalikan ke Pending Approval (${revokedCodeCount} kode & ${revokedSessCount} sesi dicabut). Tidak ada notifikasi dikirim.`,
            `Request for ${resetPendingTarget.fullName} reverted to Pending Approval (${revokedCodeCount} codes & ${revokedSessCount} sessions revoked). No notification sent.`
          ),
          'success'
        );
        const rid = resetPendingTarget.id;
        setResetPendingTarget(null);
        setResetPendingReason('');
        if (onStatusChanged) onStatusChanged();
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        if (selectedRequest?.id === rid) await fetchAccessHistory(rid);
      } else {
        showToast(
          json.error ||
            bi(
              'Gagal mengembalikan permohonan ke Pending Approval.',
              'Failed to reset request to Pending Approval.'
            ),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddAdminNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || actionBusy) return;
    if (adminNoteInput.trim().length < 2) {
      showToast(
        bi('Catatan admin minimal 2 karakter.', 'Admin note must be at least 2 characters.'),
        'error'
      );
      return;
    }
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(selectedRequest.id)}/notes`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: adminNoteInput.trim() }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi('Catatan admin berhasil ditambahkan.', 'Admin note added successfully.'),
          'success'
        );
        setAdminNoteInput('');
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        await fetchAccessHistory(selectedRequest.id);
      } else {
        showToast(
          json.error || bi('Gagal menyimpan catatan admin.', 'Failed to save admin note.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssignSales = async (requestId: string, salesPic: string) => {
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(requestId)}/assign-sales`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ salesPic }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(`PIC Penjualan diperbarui ke ${salesPic}.`, `Sales PIC updated to ${salesPic}.`),
          'success'
        );
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
      } else {
        showToast(
          json.error || bi('Gagal memperbarui PIC Penjualan.', 'Failed to update Sales PIC.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    }
  };

  const handleMarkContacted = async (reqItem: EnrichedApprovalRequest) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(reqItem.id)}/mark-contacted`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            note: bi(
              `Tim Penjualan melakukan tindak lanjut WhatsApp untuk demo "${reqItem.demoName}" (${getAccessStatusLabel(reqItem.accessStatus)}).`,
              `Sales team performed a WhatsApp follow-up for the "${reqItem.demoName}" demo (${reqItem.accessStatus}).`
            ),
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(
            `Tindak lanjut ${reqItem.fullName} dicatat sebagai Sudah Dihubungi.`,
            `Follow-up for ${reqItem.fullName} recorded as Contacted.`
          ),
          'success'
        );
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
      } else {
        showToast(
          json.error || bi('Gagal mencatat tindak lanjut.', 'Failed to log follow-up.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleExtendAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || actionBusy) return;
    if (extendReason.trim().length < 5) {
      showToast(
        bi(
          'Alasan perpanjangan wajib diisi minimal 5 karakter.',
          'Extension reason must be at least 5 characters.'
        ),
        'error'
      );
      return;
    }
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(selectedRequest.id)}/extend`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ addedHours: extendHours, reason: extendReason.trim() }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(
            `Akses demo diperpanjang +${extendHours} jam.`,
            `Demo access extended by +${extendHours} hours.`
          ),
          'success'
        );
        setExtendReason('');
        setShowExtendBox(false);
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        await fetchAccessHistory(selectedRequest.id);
      } else {
        showToast(
          json.error || bi('Gagal memperpanjang akses.', 'Failed to extend access.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRevokeAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(selectedRequest.id)}/revoke`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason:
              revokeReason.trim() ||
              bi('Dicabut oleh Admin Smart Tech', 'Revoked by Smart Tech Admin'),
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(
            'Kode & sesi demo berhasil dicabut secara langsung.',
            'Demo access code and active sessions have been revoked.'
          ),
          'info'
        );
        setRevokeReason('');
        setShowRevokeBox(false);
        if (onStatusChanged) onStatusChanged();
        invalidateAdminCache('demo-approvals:');
        invalidateAdminCache('dashboard:summary');
        await fetchApprovals({ force: true, refresh: true });
        await fetchAccessHistory(selectedRequest.id);
      } else {
        showToast(
          json.error || bi('Gagal mencabut akses.', 'Failed to revoke access.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Failed to reach the server.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const analytics = data?.analytics;
  const rows = data?.registrations || [];
  const pagination = data?.pagination;
  const totalFiltered = pagination?.total ?? rows.length;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const currentPage = Math.min(totalPages, Math.max(1, pagination?.page ?? page));
  const pageStart = totalFiltered > 0 ? (currentPage - 1) * (pagination?.limit || APPROVALS_PAGE_SIZE) + 1 : 0;
  const pageEnd = totalFiltered > 0 ? Math.min(totalFiltered, pageStart + rows.length - 1) : 0;
  const salesPics = data?.filterOptions?.salesPics || [
    'Tim Sales Smart Tech',
    'Raka Pratama (Account Executive)',
    'Nadia Kusuma (Sales Consultant)',
    'Aditya Pratama (Technical Lead)',
  ];

  const awaitingCount =
    activeTab === 'Awaiting Redemption'
      ? totalFiltered
      : rows.filter((r) => r.accessStatus === 'Awaiting Redemption').length;

  const filterTabs: Array<{ id: FilterTabId; label: string; count?: number }> = [
    { id: 'all', label: bi('Semua Permintaan', 'All Requests'), count: analytics?.totalDemoRequests },
    {
      id: 'Pending Approval',
      label: bi('Menunggu Persetujuan', 'Pending Approval'),
      count: analytics?.pendingApprovalCount,
    },
    { id: 'Approved', label: bi('Disetujui — Kode Demo Terbit', 'Approved — Code Issued'), count: analytics?.approvedRequestsCount },
    {
      id: 'Awaiting Redemption',
      label: bi('Menunggu Customer Mengakses', 'Awaiting Customer Access'),
      count: activeTab === 'Awaiting Redemption' ? awaitingCount : undefined,
    },
    { id: 'Active', label: bi('Demo Sedang Digunakan', 'Demo In Use'), count: analytics?.activeDemoAccess },
    { id: 'Expired', label: bi('Kedaluwarsa', 'Expired'), count: analytics?.expiredDemoAccess },
    { id: 'Rejected', label: bi('Ditolak', 'Rejected'), count: analytics?.rejectedRequestsCount },
  ];

  const activeTabLabel = filterTabs.find((t) => t.id === activeTab)?.label || activeTab;

  const canRegenerateCode = (item: EnrichedApprovalRequest) => {
    if (item.approvalStatus !== 'Approved') return false;
    return (
      item.accessStatus === 'Awaiting Redemption' ||
      item.accessStatus === 'Expired' ||
      item.accessStatus === 'Revoked'
    );
  };

  const canExtendDuration = (item: EnrichedApprovalRequest) => {
    if (item.approvalStatus !== 'Approved') return false;
    return Boolean(item.demoAccessStartedAt || item.codeRedeemedAt || item.grantedAt);
  };

  return (
    <div className="space-y-6 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-blue">
            {bi('Manajemen Permintaan Demo Customer', 'Customer Demo Request Management')}
          </span>
          <h1 className="type-h2 font-extrabold text-navy mt-0.5">
            {bi('Permintaan Demo', 'Demo Requests')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Hanya menampilkan permintaan demo dari customer (terpisah dari lead konsultasi/kontak). Konfirmasi permintaan untuk menerbitkan kode DEMOSDI### (berlaku 7 hari) yang tersimpan dan siap dikirim via WhatsApp.',
              'Displays customer demo requests only (separate from consultation/contact leads). Confirm a request to issue a persistent DEMOSDI### code (valid 7 days) ready for WhatsApp delivery.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fetchApprovals({ force: true, refresh: true })}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-navy text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">refresh</span>
            <span>{bi('Muat Ulang', 'Refresh')}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/demo-leads')}
            className="min-h-[44px] px-3.5 py-2 rounded-lg bg-navy hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">fact_check</span>
            <span>{bi('Pipeline Penjualan Prospek Demo', 'Demo Leads Sales Pipeline')}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {bi('Menunggu Persetujuan', 'Pending Approval')}
          </div>
          <div className="type-metric-sm font-extrabold text-amber-600 mt-1">
            {analytics?.pendingApprovalCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {bi('Perlu tinjauan admin', 'Needs admin review')}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {bi('Disetujui', 'Approved')}
          </div>
          <div className="type-metric-sm font-extrabold text-emerald-600 mt-1">
            {analytics?.approvedRequestsCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {bi('Kode diterbitkan', 'Access code issued')}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {bi('Aktif (168 Jam)', 'Active (168h)')}
          </div>
          <div className="type-metric-sm font-extrabold text-[#2F70F2] mt-1">
            {analytics?.activeDemoAccess ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {bi('Sedang digunakan', 'Currently in use')}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {bi('Berakhir ≤ 24 Jam', 'Expiring ≤ 24h')}
          </div>
          <div className="type-metric-sm font-extrabold text-amber-700 mt-1">
            {analytics?.expiringWithin24Hours ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {bi('Prioritas tindak lanjut WA', 'WhatsApp follow-up priority')}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {bi('Kedaluwarsa / Dicabut', 'Expired / Revoked')}
          </div>
          <div className="type-metric-sm font-extrabold text-slate-700 mt-1">
            {(analytics?.expiredDemoAccess ?? 0) + (analytics?.revokedDemoAccess ?? 0)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {bi('Tindak lanjut konversi', 'Conversion follow-up')}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {bi('Ditolak', 'Rejected')}
          </div>
          <div className="type-metric-sm font-extrabold text-rose-600 mt-1">
            {analytics?.rejectedRequestsCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {bi('Tercatat dengan alasan', 'Logged with reason')}
          </div>
        </div>
      </div>

      {/* Filter Tabs + Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setPage(1);
                }}
                className={`min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-navy text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-navy'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <span className="material-symbols-outlined text-slate-400 text-lg absolute left-3.5 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bi(
                'Cari berdasarkan nama, email, WhatsApp, ID Pengajuan (DREQ-...), bisnis, atau demo...',
                'Search by name, email, WhatsApp, Request ID (DREQ-...), business, or demo...'
              )}
              className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-navy outline-none focus:border-blue"
            />
          </div>
          <select
            value={marketingStatusFilter}
            onChange={(e) => {
              setMarketingStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label={bi('Filter status follow-up marketing', 'Filter marketing follow-up status')}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-navy outline-none focus:border-blue sm:w-64"
          >
            <option value="all">{bi('Semua Status Follow-up', 'All Follow-up Statuses')}</option>
            {MARKETING_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {isSuperAdmin && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-navy">
                {bi('Ringkasan Beban Marketing', 'Marketing Workload Summary')}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/admin/users-roles')}
                className="text-[11px] font-semibold text-[#2F70F2] hover:underline cursor-pointer"
              >
                {bi('Kelola Akun Marketing →', 'Manage Marketing Accounts →')}
              </button>
            </div>
            {marketingWorkload.length === 0 ? (
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {bi(
                    'Belum ada akun dengan peran MARKETING. Buat akun staf marketing di menu Pengguna & Peran untuk mulai menugaskan permintaan demo.',
                    'No MARKETING accounts exist yet. Create staff marketing accounts in Users & Roles to start assigning demo requests.'
                  )}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {marketingWorkload.map((mw) => (
                  <div
                    key={mw.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy truncate">{mw.name}</span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          mw.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {mw.status === 'active' ? bi('Aktif', 'Active') : bi('Nonaktif', 'Inactive')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-2.5">
                      <span>
                        {bi('Ditugaskan', 'Assigned')}: <strong className="text-navy">{mw.totalAssigned}</strong>
                      </span>
                      <span>
                        {bi('Follow-up', 'Follow-up')}: <strong className="text-[#2F70F2]">{mw.needsFollowUp}</strong>
                      </span>
                      <span>
                        {bi('Menunggu Admin', 'Awaiting Admin')}:{' '}
                        <strong className="text-purple-700">{mw.waitingAdminConfirmation}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="text-[11px] text-slate-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-start gap-2">
              <span className="material-symbols-outlined text-sm text-amber-700 shrink-0 mt-0.5">
                info
              </span>
              <span>
                {marketingConfig?.notice ||
                  bi(
                    'Mode WhatsApp saat ini: tautan manual wa.me (satu arah). Kotak masuk bersama WhatsApp Business API & webhook masuk belum terhubung.',
                    'Current WhatsApp mode: manual wa.me link (one-way). Shared WhatsApp Business API inbox & incoming webhook are not yet configured.'
                  )}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Request List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <span className="material-symbols-outlined animate-spin text-blue text-2xl">
              progress_activity
            </span>
            <span>
              {bi('Memuat daftar pengajuan akses demo...', 'Loading demo access requests...')}
            </span>
          </div>
        ) : loadError && rows.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <span className="material-symbols-outlined text-4xl text-rose-400">error</span>
            <p className="text-sm font-semibold text-navy">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchApprovals({ force: true, refresh: true })}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-navy hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">refresh</span>
              <span>{bi('Coba Lagi', 'Try Again')}</span>
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-300">inbox</span>
            <p className="text-sm font-semibold text-navy">
              {bi(
                `Tidak ada pengajuan untuk filter "${activeTabLabel}"`,
                `No requests found for filter "${activeTabLabel}"`
              )}
            </p>
            <p className="text-xs text-slate-500">
              {bi(
                'Coba pilih tab status lain atau hapus kata kunci pencarian.',
                'Try selecting another status tab or clearing your search query.'
              )}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map((item) => {
              const unifiedBadge = getUnifiedStatusBadge(item);
              const quickActive = hasActiveQuickCode(item);
              const quickExpired = isQuickCodeExpired(item);
              const accessBadge =
                ACCESS_BADGE_MAP[item.accessStatus] ||
                'bg-slate-100 text-slate-700 border-slate-200';
              const codeStatus: DemoAccessCodeStatus = item.codeStatus || 'Not Issued';
              const isActionable =
                item.approvalStatus === 'Pending Approval' ||
                item.approvalStatus === 'Under Review';
              const needsFollowUp =
                item.accessStatus === 'Expiring Soon' || item.accessStatus === 'Expired';

              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                >
                  {/* Prospect & Request Info */}
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-[#2F70F2]">{item.id}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${unifiedBadge.className}`}
                      >
                        {unifiedBadge.label}
                      </span>
                      {item.activeQuickCode && (
                        <span
                          className={`px-2 py-0.5 rounded-md border font-mono text-[11px] font-bold ${
                            quickActive
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-red-50 text-red-700 border-red-200 line-through'
                          }`}
                        >
                          {item.activeQuickCode}
                          {quickExpired ? ` (${bi('Kedaluwarsa', 'Expired')})` : ''}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${accessBadge}`}
                      >
                        {bi('Akses', 'Access')}: {getAccessStatusLabel(item.accessStatus)}
                      </span>
                      {item.marketingStatus && (
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                            MARKETING_STATUS_BADGE_MAP[item.marketingStatus] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {item.marketingStatus}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2">
                      <h3 className="font-heading font-bold text-sm sm:text-base text-navy">
                        {item.fullName}
                      </h3>
                      <span className="text-xs text-slate-500">
                        {item.businessName} · {item.selectedService}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <span className="material-symbols-outlined text-sm text-slate-400">
                          devices
                        </span>
                        <strong className="text-navy">{item.demoName}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 break-all">
                        <span className="material-symbols-outlined text-sm text-slate-400">
                          mail
                        </span>
                        <span>{item.email}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <span className="material-symbols-outlined text-sm text-slate-400">
                          call
                        </span>
                        <span>{item.whatsapp}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span>
                        {bi('Diajukan', 'Submitted')}: {formatWib(item.registeredAt, lang)}
                      </span>
                      {item.codeIssuedAt && (
                        <span>
                          {bi('Kode terbit', 'Code issued')}:{' '}
                          <strong className="text-navy">{formatWib(item.codeIssuedAt, lang)}</strong>
                        </span>
                      )}
                      {item.codeExpiresAt && codeStatus === 'Active' && (
                        <span className="text-indigo-700 font-medium">
                          {bi('Batas tukar kode', 'Redeem by')}: {formatWib(item.codeExpiresAt, lang)}
                        </span>
                      )}
                      {item.codeRedeemedAt && (
                        <span className="text-emerald-700 font-medium">
                          {bi('Diaktifkan', 'Activated')}: {formatWib(item.codeRedeemedAt, lang)} (
                          {formatRemainingShort(item.remainingMs, item.accessStatus, lang)})
                        </span>
                      )}
                      {item.expiresAt && (
                        <span>
                          {bi('Berakhir', 'Expires')}:{' '}
                          <strong className="text-navy">{formatWib(item.expiresAt, lang)}</strong>
                        </span>
                      )}
                      {item.rejectionReason && (
                        <span className="text-rose-700">
                          {bi('Alasan penolakan', 'Rejection reason')}: {item.rejectionReason}
                        </span>
                      )}
                      <span>
                        {bi('Marketing PIC', 'Marketing PIC')}:{' '}
                        <strong className="text-navy">
                          {item.assignedMarketingName ||
                            bi('Belum Ditugaskan', 'Unassigned')}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Quick Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isSuperAdmin && item.approvalStatus !== 'Rejected' && !quickActive && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleConfirmAndGenerateCode(item)}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">vpn_key</span>
                        <span>
                          {actionBusy
                            ? bi('Menerbitkan Kode...', 'Issuing Code...')
                            : bi('SETUJUI & TERBITKAN KODE DEMO', 'APPROVE & ISSUE DEMO CODE')}
                        </span>
                      </button>
                    )}

                    {isSuperAdmin && quickActive && (() => {
                      const waInfo = buildQuickCodeWhatsAppInfo(item);
                      return waInfo.blocked ? (
                        <button
                          type="button"
                          disabled
                          title={waInfo.error}
                          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-200 text-slate-500 text-xs font-bold inline-flex items-center gap-1.5 cursor-not-allowed"
                        >
                          <span className="material-symbols-outlined text-base">chat_error</span>
                          <span>{bi('KONFIRMASI VIA WHATSAPP', 'CONFIRM VIA WHATSAPP')}</span>
                        </button>
                      ) : (
                        <a
                          href={waInfo.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-base">chat</span>
                          <span>{bi('KONFIRMASI VIA WHATSAPP', 'CONFIRM VIA WHATSAPP')}</span>
                        </a>
                      );
                    })()}

                    {canResetToPending(item) && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => {
                          setResetPendingTarget(item);
                          setResetPendingReason('');
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 text-amber-900 border border-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">restart_alt</span>
                        <span>{bi('Reset Approval to Pending', 'Reset Approval to Pending')}</span>
                      </button>
                    )}

                    {isActionable && (
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(item);
                          setRejectReason('');
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">cancel</span>
                        <span>{bi('Tolak', 'Reject')}</span>
                      </button>
                    )}

                    {canRegenerateCode(item) && !item.activeQuickCode && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegenTarget(item);
                          setRegenCodeExpHours(0);
                          setRegenNote('');
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2F70F2] border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">autorenew</span>
                        <span>{bi('Kode Hash Legacy', 'Legacy Hash Code')}</span>
                      </button>
                    )}

                    {needsFollowUp && (() => {
                      const waHref = buildFollowUpWhatsAppHref(item, lang);
                      return waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-base">chat</span>
                          <span>{bi('Tindak Lanjut WA', 'WhatsApp Follow-Up')}</span>
                        </a>
                      ) : (
                        <span
                          title={bi('Nomor WhatsApp atau kategori demo belum valid', 'Invalid WhatsApp number or missing demo category')}
                          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-not-allowed"
                        >
                          <span className="material-symbols-outlined text-base">chat_error</span>
                          <span>{bi('WA Belum Valid', 'WA Invalid')}</span>
                        </span>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRequest(item);
                        setShowExtendBox(false);
                        setShowRevokeBox(false);
                      }}
                      className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-navy text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-base">visibility</span>
                      <span>{bi('Lihat Detail', 'View Details')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="px-4 sm:px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <span className="text-xs text-slate-600 tabular-nums">
              {bi(
                `Menampilkan ${pageStart}–${pageEnd} dari ${totalFiltered} pengajuan`,
                `Showing ${pageStart}–${pageEnd} of ${totalFiltered} requests`
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-navy text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{bi('Sebelumnya', 'Previous')}</span>
              </button>
              <span className="text-xs font-semibold text-navy px-2 tabular-nums">
                {bi(`Halaman ${currentPage} / ${totalPages}`, `Page ${currentPage} / ${totalPages}`)}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-navy text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{bi('Berikutnya', 'Next')}</span>
                <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ONE-TIME ACCESS CODE REVEAL & WHATSAPP HANDOFF MODAL */}
      {issuedCodeModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-slate-950/70 flex items-start sm:items-center justify-center p-4 pt-6 sm:pt-4 overflow-y-auto"
        >
          <div className="w-full max-w-[calc(100vw-2rem)] sm:max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#171E24] text-white p-5 sm:p-6 flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00D2D3]">
                  <span className="material-symbols-outlined text-base">verified_user</span>
                  <span>
                    {issuedCodeModal.isRegenerated
                      ? bi('Kode Akses Baru Diterbitkan', 'New Access Code Issued')
                      : bi('Pengajuan Disetujui & Kode Diterbitkan', 'Request Approved & Code Issued')}
                  </span>
                </div>
                <h3 className="font-heading font-extrabold text-lg sm:text-xl mt-1">
                  {bi('Kode Akses Khusus', 'Private Access Code')} — {issuedCodeModal.requestId}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {issuedCodeModal.fullName} ({issuedCodeModal.businessName}) · {issuedCodeModal.demoName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedCodeModal(null)}
                aria-label={bi('Tutup modal kode akses', 'Close access code dialog')}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Security one-time reveal warning */}
              <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
                <span className="material-symbols-outlined text-amber-700 text-lg mt-0.5 shrink-0">
                  warning
                </span>
                <div className="space-y-0.5 leading-relaxed">
                  <div className="font-bold">
                    {bi('Ditampilkan Satu Kali Demi Keamanan', 'Displayed Once for Security')}
                  </div>
                  <p>{issuedCodeModal.manualWhatsAppNotice}</p>
                </div>
              </div>

              {/* Plaintext Access Code Box */}
              <div className="rounded-2xl bg-[#F0F7FF] border-2 border-[#2F70F2]/30 p-4 sm:p-5 text-center space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {bi('Kode Akses Demo Privat', 'Private Demo Access Code')} (
                  {issuedCodeModal.codeId || 'CSPRNG'})
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.14em] text-[#171E24] select-all break-all">
                  {issuedCodeModal.accessCode}
                </div>
                <div className="text-[11px] text-slate-600">
                  {bi('Status kode:', 'Code status:')}{' '}
                  <strong className="text-navy">
                    {issuedCodeModal.codeExpiresAt
                      ? bi(
                          `Batas tukar ${formatWib(issuedCodeModal.codeExpiresAt, lang)}`,
                          `Redeem by ${formatWib(issuedCodeModal.codeExpiresAt, lang)}`
                        )
                      : bi('Aktif sampai digunakan', 'Active until redeemed')}
                  </strong>{' '}
                  ·{' '}
                  {bi(
                    'Durasi 7 × 24 jam (168 jam) dimulai saat kode diaktifkan.',
                    '7 × 24-hour (168-hour) window starts upon code redemption.'
                  )}
                </div>
                <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(issuedCodeModal.accessCode);
                      if (ok) {
                        setCopiedCode(true);
                        showToast(
                          bi('Kode akses berhasil disalin!', 'Access code copied!'),
                          'success'
                        );
                        window.setTimeout(() => setCopiedCode(false), 3000);
                      }
                    }}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#171E24] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">
                      {copiedCode ? 'check' : 'content_copy'}
                    </span>
                    <span>
                      {copiedCode
                        ? bi('Kode Tersalin!', 'Code Copied!')
                        : bi('Salin Kode Akses', 'Copy Access Code')}
                    </span>
                  </button>
                  {issuedCodeModal.whatsappUrl && issuedCodeModal.whatsappMessage && (
                    <a
                      href={issuedCodeModal.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm"
                    >
                      <span className="material-symbols-outlined text-base">chat</span>
                      <span>
                        {bi('Buka WhatsApp', 'Open WhatsApp')} ({issuedCodeModal.whatsapp})
                      </span>
                    </a>
                  )}
                </div>
              </div>

              {/* Prefilled WhatsApp Message Preview or Warning */}
              {issuedCodeModal.whatsappMessage ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy">
                      {bi(
                        'Template Pesan WhatsApp (Siap Kirim)',
                        'WhatsApp Message Template (Ready to Send)'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextToClipboard(issuedCodeModal.whatsappMessage);
                        if (ok) {
                          setCopiedWaMsg(true);
                          showToast(
                            bi(
                              'Template pesan WhatsApp disalin!',
                              'WhatsApp message template copied!'
                            ),
                            'success'
                          );
                          window.setTimeout(() => setCopiedWaMsg(false), 3000);
                        }
                      }}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline inline-flex items-center gap-1 cursor-pointer min-h-[32px]"
                    >
                      <span className="material-symbols-outlined text-sm">
                        {copiedWaMsg ? 'check' : 'content_copy'}
                      </span>
                      <span>
                        {copiedWaMsg
                          ? bi('Pesan Tersalin', 'Message Copied')
                          : bi('Salin Pesan', 'Copy Message')}
                      </span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5 max-h-48 overflow-y-auto leading-relaxed">
                    {issuedCodeModal.whatsappMessage}
                  </pre>
                  <p className="text-[11px] text-slate-500">
                    {bi(
                      'Catatan: Sistem tidak mengirim pesan WhatsApp otomatis di latar belakang. Klik Buka WhatsApp untuk mengirim kode langsung kepada calon klien.',
                      'Note: The system does not send automated WhatsApp messages in the background. Click Open WhatsApp to send the code directly to the prospect.'
                    )}
                  </p>
                </div>
              ) : (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1"
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-base text-amber-700">warning</span>
                    <span>
                      {bi(
                        'Pesan WhatsApp Konfirmasi Tidak Dibuat',
                        'WhatsApp Confirmation Message Was Not Generated'
                      )}
                    </span>
                  </div>
                  <p className="leading-relaxed">
                    {issuedCodeModal.whatsappError ||
                      bi(
                        'URL demo produk belum dikonfigurasi di database. Lengkapi URL di menu Manajemen Demo sebelum mengirim pesan WhatsApp kepada customer.',
                        'The product demo URL is not configured in the database. Configure it in Demo Management before sending a WhatsApp message.'
                      )}
                  </p>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setIssuedCodeModal(null)}
                  className="min-h-[44px] px-5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-navy text-xs font-bold cursor-pointer"
                >
                  {bi('Selesai & Tutup', 'Done & Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* APPROVE CONFIRMATION MODAL */}
      {confirmApproveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-start sm:items-center justify-center p-4 pt-8 sm:pt-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmApproveTarget(null);
          }}
        >
          <div className="w-full max-w-[calc(100vw-2rem)] sm:max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase font-bold text-emerald-700">
                  {bi('Setujui & Terbitkan Kode Akses', 'Approve & Issue Access Code')}
                </span>
                <h3 className="font-heading font-bold text-lg text-navy mt-0.5">
                  {bi('Setujui Pengajuan', 'Approve Request')} {confirmApproveTarget.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmApproveTarget(null)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
              <p className="font-bold">
                {confirmApproveTarget.fullName} — {confirmApproveTarget.businessName}
              </p>
              <p>Demo: {confirmApproveTarget.demoName}</p>
              <p>
                {bi(
                  'Menyetujui pengajuan ini akan menghasilkan kode akses acak sekali pakai (disimpan sebagai hash). Durasi 7 × 24 jam (168 jam) belum berjalan sampai calon klien menukarkan kode tersebut.',
                  'Approving this request will generate a one-time random access code (stored as a hash). The 7 × 24-hour (168-hour) window will not start until the prospect redeems the code.'
                )}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Masa Berlaku Penukaran Kode', 'Code Redemption Validity')}
              </label>
              <select
                value={approveCodeExpHours}
                onChange={(e) => setApproveCodeExpHours(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy outline-none focus:border-blue"
              >
                <option value={0}>
                  {bi(
                    'Aktif sampai digunakan (Default — tidak kedaluwarsa sebelum diaktifkan)',
                    'Active until redeemed (Default — does not expire before activation)'
                  )}
                </option>
                <option value={24}>
                  {bi('24 jam sejak diterbitkan (Opsional)', '24 hours from issuance (Optional)')}
                </option>
                <option value={48}>{bi('48 jam (2 hari)', '48 hours (2 days)')}</option>
                <option value={72}>{bi('72 jam (3 hari)', '72 hours (3 days)')}</option>
                <option value={168}>{bi('168 jam (7 hari)', '168 hours (7 days)')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Catatan Admin (Opsional)', 'Admin Note (Optional)')}
              </label>
              <textarea
                rows={2}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder={bi(
                  'Contoh: Prospek terverifikasi, kirim kode via WhatsApp segera...',
                  'Example: Verified prospect, send code via WhatsApp promptly...'
                )}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-blue"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmApproveTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                {bi('Batal', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleApproveSubmit}
                disabled={actionBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {actionBusy
                  ? bi('Menerbitkan Kode...', 'Issuing Code...')
                  : bi('Setujui & Terbitkan Kode Akses', 'Approve & Generate Access Code')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REGENERATE CODE MODAL */}
      {regenTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-start sm:items-center justify-center p-4 pt-8 sm:pt-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRegenTarget(null);
          }}
        >
          <div className="w-full max-w-[calc(100vw-2rem)] sm:max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase font-bold text-[#2F70F2]">
                  {bi('Terbitkan Ulang Kode Privat', 'Regenerate Private Code')}
                </span>
                <h3 className="font-heading font-bold text-lg text-navy mt-0.5">
                  {bi('Terbitkan Kode Baru', 'Generate New Code')} — {regenTarget.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRegenTarget(null)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-slate-800 space-y-1">
              <p className="font-bold text-navy">
                {regenTarget.fullName} — {regenTarget.demoName}
              </p>
              <p>
                {bi(
                  'Menerbitkan kode baru akan membatalkan seluruh kode lama yang belum digunakan untuk pengajuan ini.',
                  'Issuing a new code will automatically invalidate all previously unused codes for this request.'
                )}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Masa Berlaku Penukaran Kode Baru', 'New Code Redemption Validity')}
              </label>
              <select
                value={regenCodeExpHours}
                onChange={(e) => setRegenCodeExpHours(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy outline-none focus:border-blue"
              >
                <option value={0}>
                  {bi(
                    'Aktif sampai digunakan (Default — tidak kedaluwarsa sebelum diaktifkan)',
                    'Active until redeemed (Default — does not expire before activation)'
                  )}
                </option>
                <option value={24}>
                  {bi('24 jam sejak diterbitkan (Opsional)', '24 hours from issuance (Optional)')}
                </option>
                <option value={48}>{bi('48 jam (2 hari)', '48 hours (2 days)')}</option>
                <option value={72}>{bi('72 jam (3 hari)', '72 hours (3 days)')}</option>
                <option value={168}>{bi('168 jam (7 hari)', '168 hours (7 days)')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Catatan (Opsional)', 'Note (Optional)')}
              </label>
              <input
                type="text"
                value={regenNote}
                onChange={(e) => setRegenNote(e.target.value)}
                placeholder={bi(
                  'Contoh: Kode sebelumnya kedaluwarsa sebelum dibuka klien',
                  'Example: Previous code expired before the client opened it'
                )}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-blue"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRegenTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                {bi('Batal', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleRegenerateSubmit}
                disabled={actionBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {actionBusy
                  ? bi('Membuat Kode Baru...', 'Generating New Code...')
                  : bi('Terbitkan Kode Baru', 'Issue New Code')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL (Mandatory Reason) */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-start sm:items-center justify-center p-4 pt-8 sm:pt-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectTarget(null);
          }}
        >
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-[calc(100vw-2rem)] sm:max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase font-bold text-rose-700">
                  {bi('Penolakan Pengajuan', 'Request Rejection')}
                </span>
                <h3 className="font-heading font-bold text-lg text-navy mt-0.5">
                  {bi('Tolak Pengajuan', 'Reject Request')} {rejectTarget.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="text-xs text-slate-600">
              {bi(
                `Menolak pengajuan dari ${rejectTarget.fullName} (${rejectTarget.businessName}). Tidak ada kode akses yang diterbitkan.`,
                `Rejecting request from ${rejectTarget.fullName} (${rejectTarget.businessName}). No access code will be issued.`
              )}
            </p>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Alasan Penolakan', 'Rejection Reason')} <span className="text-red-500">*</span>{' '}
                ({bi('min. 5 karakter', 'min. 5 characters')})
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={bi(
                  'Contoh: Data perusahaan/kontak tidak valid atau di luar cakupan layanan.',
                  'Example: Invalid company/contact details or outside service scope.'
                )}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                {bi('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {actionBusy
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Tolak Pengajuan', 'Reject Request')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RESET APPROVAL TO PENDING CONFIRMATION MODAL (SUPER ADMIN ONLY) */}
      {resetPendingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-start sm:items-center justify-center p-4 pt-8 sm:pt-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionBusy) setResetPendingTarget(null);
          }}
        >
          <form
            onSubmit={handleResetToPendingSubmit}
            className="w-full max-w-[calc(100vw-2rem)] sm:max-w-md bg-white rounded-2xl border border-amber-200 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase font-bold text-amber-700">
                  {bi('Khusus Super Admin', 'Super Admin Only')}
                </span>
                <h3 className="font-heading font-bold text-lg text-navy mt-0.5">
                  {bi('Reset Approval to Pending', 'Reset Approval to Pending')}
                </h3>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setResetPendingTarget(null)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-slate-800 space-y-1.5">
              <p className="font-bold text-navy">
                {resetPendingTarget.fullName} — {resetPendingTarget.businessName}
              </p>
              <p className="font-mono text-[11px] text-slate-600">
                ID: {resetPendingTarget.id} · {resetPendingTarget.demoName}
              </p>
              {resetPendingTarget.activeQuickCode && (
                <p className="font-mono text-[11px] text-amber-900">
                  {bi('Kode terkait', 'Linked code')}: <strong>{resetPendingTarget.activeQuickCode}</strong>
                </p>
              )}
              <ul className="list-disc pl-4 space-y-1 pt-1 text-[11px] text-slate-700">
                <li>
                  {bi(
                    'Status dikembalikan ke Pending Approval, Akses: Not Granted, Kode: Not Issued.',
                    'Status reverts to Pending Approval, Access: Not Granted, Code: Not Issued.'
                  )}
                </li>
                <li>
                  {bi(
                    'Kode lama (termasuk owner_demo_codes) dan sesi aktif dicabut agar tidak dapat digunakan.',
                    'Old codes (including owner_demo_codes) and active sessions are revoked so they cannot be redeemed.'
                  )}
                </li>
                <li>
                  {bi(
                    'Data customer & riwayat audit tetap utuh. Tidak ada email atau WhatsApp yang dikirim.',
                    'Customer data & audit history stay intact. No email or WhatsApp notification is sent.'
                  )}
                </li>
                <li>
                  {bi(
                    'Approval baru nanti akan menerbitkan kode baru dan menghitung durasi dari aktivasi baru.',
                    'Re-approving later will generate a brand-new code and start duration from the new activation.'
                  )}
                </li>
              </ul>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Alasan Reset (Opsional)', 'Reset Reason (Optional)')}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={resetPendingReason}
                onChange={(e) => setResetPendingReason(e.target.value)}
                placeholder={bi(
                  'Contoh: Mengembalikan permohonan ke Pending agar dapat disetujui ulang besok.',
                  'Example: Reverting request to Pending for fresh re-approval tomorrow.'
                )}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setResetPendingTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                {bi('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {actionBusy
                  ? bi('Memproses Reset...', 'Resetting...')
                  : bi('Konfirmasi Reset ke Pending', 'Confirm Reset to Pending')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DETAIL DRAWER / MODAL */}
      {selectedRequest && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-slate-950/60 flex items-start sm:items-center justify-center p-3 sm:p-4 pt-6 sm:pt-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedRequest(null);
          }}
        >
          <div className="w-full max-w-[calc(100vw-1.5rem)] sm:max-w-3xl max-h-[90dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-7 space-y-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-[#2F70F2]">
                    {selectedRequest.id}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                      APPROVAL_BADGE_MAP[selectedRequest.approvalStatus]
                    }`}
                  >
                    {getApprovalLabel(selectedRequest.approvalStatus)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                      CODE_STATUS_BADGE_MAP[selectedRequest.codeStatus || 'Not Issued']
                    }`}
                  >
                    {bi('Kode', 'Code')}:{' '}
                    {getCodeStatusLabel(selectedRequest.codeStatus || 'Not Issued')}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                      ACCESS_BADGE_MAP[selectedRequest.accessStatus]
                    }`}
                  >
                    {bi('Akses', 'Access')}: {getAccessStatusLabel(selectedRequest.accessStatus)}
                  </span>
                </div>
                <h2 className="font-heading font-extrabold text-lg sm:text-xl text-navy">
                  {selectedRequest.fullName} — {selectedRequest.businessName}
                </h2>
                <p className="text-xs text-slate-500">
                  Demo: <strong className="text-navy">{selectedRequest.demoName}</strong> ·{' '}
                  {bi('Layanan', 'Service')}: {selectedRequest.selectedService}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                aria-label={bi('Tutup detail pengajuan', 'Close request details')}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-navy hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* PERSISTENT DEMOSDI### CODE PANEL (Survives Page Refresh & Re-fetch) */}
            {selectedRequest.activeQuickCode && (() => {
              const expired = isQuickCodeExpired(selectedRequest);
              const revoked = selectedRequest.activeQuickCodeStatus === 'REVOKED';
              const isFresh = justGeneratedCodeReqId === selectedRequest.id && !expired && !revoked;
              const waInfo = buildQuickCodeWhatsAppInfo(selectedRequest);

              return (
                <div
                  className={`rounded-2xl border-2 p-4 sm:p-5 space-y-4 ${
                    expired || revoked
                      ? 'bg-red-50/70 border-red-200'
                      : 'bg-emerald-50/70 border-emerald-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`material-symbols-outlined text-xl ${
                          expired || revoked ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {expired || revoked ? 'timer_off' : 'verified'}
                      </span>
                      <h3 className="font-heading font-extrabold text-sm sm:text-base text-navy">
                        {revoked
                          ? bi('Kode Demo Dicabut', 'Demo Code Revoked')
                          : expired
                          ? bi('Kode Demo Kedaluwarsa', 'Demo Code Expired')
                          : isFresh
                          ? bi('Kode Demo Berhasil Dibuat', 'Demo Code Successfully Created')
                          : bi('Kode Demo Aktif', 'Active Demo Code')}
                      </h3>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        expired || revoked
                          ? 'bg-red-100 text-red-700 border-red-300'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      }`}
                    >
                      {revoked
                        ? bi('Dicabut', 'Revoked')
                        : expired
                        ? bi('Kedaluwarsa', 'Expired')
                        : bi('Aktif (7 Hari)', 'Active (7 Days)')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div>
                        <span className="text-slate-500">{bi('Nama customer:', 'Customer name:')}</span>{' '}
                        <strong className="text-navy">{selectedRequest.fullName}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">{bi('Produk demo:', 'Demo product:')}</span>{' '}
                        <strong className="text-navy">{selectedRequest.demoName}</strong>{' '}
                        <span className="font-mono text-[10px] text-slate-500">
                          ({selectedRequest.demoSlug})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">{bi('Status kode:', 'Code status:')}</span>{' '}
                        <strong className={expired || revoked ? 'text-red-700' : 'text-emerald-700'}>
                          {revoked
                            ? bi('Dicabut', 'Revoked')
                            : expired
                            ? bi('Kode Kedaluwarsa', 'Expired')
                            : bi('Aktif & Siap Dikirim', 'Active & Ready')}
                        </strong>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div>
                        <span className="text-slate-500">{bi('Waktu pembuatan:', 'Created at:')}</span>{' '}
                        <strong className="text-navy">
                          {formatWib(selectedRequest.activeQuickCodeCreatedAt, lang)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">{bi('Waktu kedaluwarsa:', 'Expires at:')}</span>{' '}
                        <strong className={expired ? 'text-red-700' : 'text-navy'}>
                          {formatWib(selectedRequest.activeQuickCodeExpiresAt, lang)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200 p-4 text-center space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {bi('Kode Akses Demo', 'Demo Access Code')}
                    </div>
                    <div
                      className={`font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.14em] select-all break-all ${
                        expired || revoked ? 'text-red-700 line-through' : 'text-[#171E24]'
                      }`}
                    >
                      {selectedRequest.activeQuickCode}
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!selectedRequest.activeQuickCode) return;
                          const ok = await copyTextToClipboard(selectedRequest.activeQuickCode);
                          if (ok) {
                            setCopiedQuickCode(true);
                            showToast(
                              bi('Kode demo berhasil disalin!', 'Demo code copied!'),
                              'success'
                            );
                            window.setTimeout(() => setCopiedQuickCode(false), 3000);
                          }
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#171E24] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">
                          {copiedQuickCode ? 'check' : 'content_copy'}
                        </span>
                        <span>
                          {copiedQuickCode
                            ? bi('Kode Tersalin', 'Code Copied')
                            : bi('Salin Kode', 'Copy Code')}
                        </span>
                      </button>

                      {waInfo.blocked ? (
                        <button
                          type="button"
                          disabled
                          title={waInfo.error}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 text-slate-500 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed"
                        >
                          <span className="material-symbols-outlined text-base">chat_error</span>
                          <span>{bi('KONFIRMASI VIA WHATSAPP', 'CONFIRM VIA WHATSAPP')}</span>
                        </button>
                      ) : (
                        <a
                          href={waInfo.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm"
                        >
                          <span className="material-symbols-outlined text-base">chat</span>
                          <span>{bi('KONFIRMASI VIA WHATSAPP', 'CONFIRM VIA WHATSAPP')}</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {waInfo.error ? (
                    <p className="text-[11px] font-medium text-red-700">{waInfo.error}</p>
                  ) : (
                    <div className="space-y-2">
                      <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-700 bg-white border border-slate-200 rounded-xl p-3 max-h-40 overflow-y-auto leading-relaxed">
                        {waInfo.message}
                      </pre>
                      <p className="text-[11px] text-slate-600">
                        {bi(
                          'Catatan jujur: Membuka WhatsApp tidak berarti pesan sudah terkirim otomatis. Admin wajib menekan tombol Kirim di aplikasi WhatsApp.',
                          'Notice: Opening WhatsApp does not automatically send the message. Admin must click Send in WhatsApp.'
                        )}
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Primary Governance Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {isSuperAdmin && selectedRequest.approvalStatus !== 'Rejected' && !hasActiveQuickCode(selectedRequest) && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleConfirmAndGenerateCode(selectedRequest)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">vpn_key</span>
                  <span>
                    {actionBusy
                      ? bi('Menerbitkan Kode Demo...', 'Issuing Demo Code...')
                      : bi('SETUJUI & TERBITKAN KODE DEMO', 'APPROVE & ISSUE DEMO CODE')}
                  </span>
                </button>
              )}

              {(selectedRequest.approvalStatus === 'Pending Approval' ||
                selectedRequest.approvalStatus === 'Under Review') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(selectedRequest);
                      setRejectReason('');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">cancel</span>
                    <span>{bi('Tolak Pengajuan', 'Reject Request')}</span>
                  </button>
                  {selectedRequest.approvalStatus === 'Pending Approval' && (
                    <button
                      type="button"
                      onClick={() => handleMarkUnderReview(selectedRequest)}
                      disabled={actionBusy}
                      className="min-h-[44px] px-3.5 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-base">fact_check</span>
                      <span>{bi('Tandai Sedang Ditinjau', 'Mark Under Review')}</span>
                    </button>
                  )}
                </>
              )}

              {canResetToPending(selectedRequest) && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => {
                    setResetPendingTarget(selectedRequest);
                    setResetPendingReason('');
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 text-amber-900 border border-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">restart_alt</span>
                  <span>{bi('Reset Approval to Pending', 'Reset Approval to Pending')}</span>
                </button>
              )}

              {canRegenerateCode(selectedRequest) && (
                <button
                  type="button"
                  onClick={() => {
                    setRegenTarget(selectedRequest);
                    setRegenCodeExpHours(0);
                    setRegenNote('');
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">autorenew</span>
                  <span>{bi('Terbitkan Kode Baru', 'Generate New Code')}</span>
                </button>
              )}

              {canExtendDuration(selectedRequest) && (
                <button
                  type="button"
                  onClick={() => {
                    setShowExtendBox((p) => !p);
                    setShowRevokeBox(false);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2F70F2] border border-blue-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">more_time</span>
                  <span>{bi('Perpanjang Durasi Demo', 'Extend Demo Duration')}</span>
                </button>
              )}

              {selectedRequest.approvalStatus === 'Approved' &&
                selectedRequest.accessStatus !== 'Revoked' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRevokeBox((p) => !p);
                      setShowExtendBox(false);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">gpp_bad</span>
                    <span>{bi('Cabut Akses', 'Revoke Access')}</span>
                  </button>
                )}

              {!hasActiveQuickCode(selectedRequest) &&
                (selectedRequest.approvalStatus === 'Rejected' ||
                  selectedRequest.accessStatus === 'Expiring Soon' ||
                  selectedRequest.accessStatus === 'Expired') &&
                (() => {
                  const waHref = buildFollowUpWhatsAppHref(selectedRequest, lang);
                  return waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-base">chat</span>
                      <span>{bi('Buka WhatsApp (Follow-up)', 'Open WhatsApp (Follow-up)')}</span>
                    </a>
                  ) : (
                    <span
                      title={bi('Nomor WhatsApp atau kategori demo belum valid', 'Invalid WhatsApp number or missing demo category')}
                      className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-base">chat_error</span>
                      <span>{bi('WA Belum Valid', 'WA Invalid')}</span>
                    </span>
                  );
                })()}

              {(selectedRequest.accessStatus === 'Expiring Soon' ||
                selectedRequest.accessStatus === 'Expired') && (
                <button
                  type="button"
                  onClick={() => handleMarkContacted(selectedRequest)}
                  disabled={actionBusy}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">task_alt</span>
                  <span>{bi('Tandai Sudah Ditindaklanjuti', 'Mark as Followed Up')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectedRequest(null);
                  onNavigate(`/admin/leads/${selectedRequest.leadId}`);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-navy text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">person</span>
                <span>
                  {bi('Prospek CRM', 'CRM Lead')} ({selectedRequest.leadId})
                </span>
              </button>
            </div>

            {/* Extend Access Inline Form */}
            {showExtendBox && (
              <form
                onSubmit={handleExtendAccess}
                className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3"
              >
                <div className="text-xs font-bold text-navy">
                  {bi('Perpanjang Durasi Demo', 'Extend Demo Duration')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Durasi Tambahan', 'Additional Duration')}
                    </label>
                    <select
                      value={extendHours}
                      onChange={(e) => setExtendHours(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy"
                    >
                      <option value={24}>{bi('+24 jam (1 hari)', '+24 hours (1 day)')}</option>
                      <option value={72}>{bi('+72 jam (3 hari)', '+72 hours (3 days)')}</option>
                      <option value={168}>{bi('+168 jam (7 hari)', '+168 hours (7 days)')}</option>
                      <option value={336}>{bi('+336 jam (14 hari)', '+336 hours (14 days)')}</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Alasan Perpanjangan *', 'Extension Reason *')}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={extendReason}
                      onChange={(e) => setExtendReason(e.target.value)}
                      placeholder={bi(
                        'Contoh: Presentasi internal manajemen klien minggu depan',
                        'Example: Client internal management presentation next week'
                      )}
                      className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowExtendBox(false)}
                    className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
                  >
                    {bi('Batal', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="min-h-[40px] px-4 rounded-lg bg-[#2F70F2] text-white text-xs font-bold cursor-pointer"
                  >
                    {bi('Simpan Perpanjangan', 'Save Extension')}
                  </button>
                </div>
              </form>
            )}

            {/* Revoke Access Inline Form */}
            {showRevokeBox && (
              <form
                onSubmit={handleRevokeAccess}
                className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-3"
              >
                <div className="text-xs font-bold text-rose-800">
                  {bi(
                    'Cabut Kode & Akses Demo (Segera Nonaktif)',
                    'Revoke Access Code & Demo Session (Immediate)'
                  )}
                </div>
                <input
                  type="text"
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder={bi(
                    'Alasan pencabutan akses (opsional)...',
                    'Reason for revoking access (optional)...'
                  )}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-rose-300 bg-white text-xs text-navy"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRevokeBox(false)}
                    className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
                  >
                    {bi('Batal', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="min-h-[40px] px-4 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    {bi('Konfirmasi Cabut Akses', 'Confirm Revoke Access')}
                  </button>
                </div>
              </form>
            )}

            {/* Complete Details Grid (All Required Metadata) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-navy uppercase text-[10px] tracking-wider">
                  {bi('Data Calon Klien', 'Prospect Details')}
                </div>
                <div className="space-y-1.5">
                  <div>
                    <span className="text-slate-500">{bi('Nama:', 'Name:')}</span>{' '}
                    <strong className="text-navy">{selectedRequest.fullName}</strong>
                  </div>
                  <div className="break-all">
                    <span className="text-slate-500">Email:</span>{' '}
                    <strong className="text-navy">{selectedRequest.email}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">WhatsApp:</span>{' '}
                    <strong className="font-mono text-navy">{selectedRequest.whatsapp}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">{bi('Bisnis:', 'Business:')}</span>{' '}
                    <strong className="text-navy">{selectedRequest.businessName}</strong> (
                    {selectedRequest.businessCategory})
                  </div>
                  {selectedRequest.businessWebsite && (
                    <div className="break-all">
                      <span className="text-slate-500">Website:</span>{' '}
                      <span className="text-blue">{selectedRequest.businessWebsite}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-500">
                      {bi('Pipeline Penjualan:', 'Sales Pipeline:')}
                    </span>{' '}
                    <strong className="text-navy">
                      {translateStatus(selectedRequest.pipelineStatus)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-navy uppercase text-[10px] tracking-wider">
                  {bi('Siklus Kode & Sesi Demo', 'Code & Demo Session Lifecycle')}
                </div>
                <div className="space-y-1.5">
                  <div>
                    <span className="text-slate-500">{bi('Diajukan:', 'Submitted:')}</span>{' '}
                    <strong className="text-navy">
                      {formatWib(selectedRequest.registeredAt, lang)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">{bi('Disetujui:', 'Approved:')}</span>{' '}
                    <strong className="text-navy">
                      {selectedRequest.approvedAt
                        ? `${formatWib(selectedRequest.approvedAt, lang)} (${selectedRequest.approvedBy || 'Admin'})`
                        : bi('Belum disetujui', 'Not approved yet')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {bi('Kode Diterbitkan:', 'Code Issued At:')}
                    </span>{' '}
                    <strong className="text-navy">
                      {formatWib(selectedRequest.codeIssuedAt, lang)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {bi('Masa Berlaku Kode:', 'Code Expiration:')}
                    </span>{' '}
                    <strong className="text-navy">
                      {selectedRequest.codeExpiresAt
                        ? formatWib(selectedRequest.codeExpiresAt, lang)
                        : selectedRequest.codeIssuedAt
                        ? bi('Aktif sampai digunakan', 'Active until redeemed')
                        : '-'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {bi('Kode Diaktifkan:', 'Code Redeemed At:')}
                    </span>{' '}
                    <strong className="text-emerald-700">
                      {formatWib(selectedRequest.codeRedeemedAt, lang)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {bi('Demo Dimulai:', 'Demo Started At:')}
                    </span>{' '}
                    <strong className="text-navy">
                      {formatWib(
                        selectedRequest.demoAccessStartedAt || selectedRequest.grantedAt,
                        lang
                      )}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {bi('Demo Berakhir:', 'Demo Expires At:')}
                    </span>{' '}
                    <strong className="text-navy">
                      {formatWib(selectedRequest.expiresAt, lang)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {bi('Sisa Durasi:', 'Remaining Duration:')}
                    </span>{' '}
                    <strong className="text-[#2F70F2]">
                      {formatRemainingShort(
                        selectedRequest.remainingMs,
                        selectedRequest.accessStatus,
                        lang
                      )}
                    </strong>
                  </div>
                  {selectedRequest.rejectionReason && (
                    <div className="text-rose-700 pt-1">
                      <strong>{bi('Alasan Penolakan:', 'Rejection Reason:')}</strong>{' '}
                      {selectedRequest.rejectionReason}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Marketing PIC Assignment (Super Admin Only) & Security Notice */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-bold text-navy uppercase text-[10px] tracking-wider">
                    {bi('Marketing Penanggung Jawab', 'Assigned Marketing PIC')}
                  </label>
                  {selectedRequest.marketingStatus && (
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                        MARKETING_STATUS_BADGE_MAP[selectedRequest.marketingStatus] ||
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {selectedRequest.marketingStatus}
                    </span>
                  )}
                </div>
                {isSuperAdmin ? (
                  <div className="space-y-2">
                    <div className="text-[11px] text-slate-600">
                      {bi('Aktif saat ini:', 'Currently active:')}{' '}
                      <strong className="text-navy">
                        {selectedRequest.assignedMarketingName ||
                          bi('Belum Ditugaskan', 'Unassigned')}
                      </strong>
                    </div>
                    <select
                      value={assignMarketingSelection}
                      onChange={(e) => setAssignMarketingSelection(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy"
                    >
                      <option value="">
                        {bi('-- Pilih Staf Marketing --', '-- Select Marketing Staff --')}
                      </option>
                      {marketingStaffList
                        .filter((m) => m.status === 'active')
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.email})
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      value={assignMarketingNote}
                      onChange={(e) => setAssignMarketingNote(e.target.value)}
                      placeholder={bi(
                        'Catatan penugasan / alasan penggantian (opsional)...',
                        'Assignment note / reassignment reason (optional)...'
                      )}
                      className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy outline-none focus:border-blue"
                    />
                    <button
                      type="button"
                      disabled={!assignMarketingSelection || assignMarketingBusy}
                      onClick={() => handleAssignMarketing(selectedRequest.id)}
                      className="w-full min-h-[40px] px-3.5 rounded-lg bg-[#2F70F2] hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {assignMarketingBusy
                        ? bi('Menyimpan...', 'Saving...')
                        : selectedRequest.assignedMarketingId
                          ? bi('Ganti Marketing Penanggung Jawab', 'Reassign Marketing PIC')
                          : bi('Tetapkan Marketing Penanggung Jawab', 'Assign Marketing PIC')}
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-600">
                    {selectedRequest.assignedMarketingName || bi('Belum Ditugaskan', 'Unassigned')}
                  </p>
                )}

                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <label className="block font-semibold text-slate-500 uppercase text-[10px] tracking-wider">
                    {bi('Label PIC Sales (Lama)', 'Legacy Sales PIC Label')}
                  </label>
                  <select
                    value={selectedRequest.salesPic || 'Tim Sales Smart Tech'}
                    onChange={(e) => handleAssignSales(selectedRequest.id, e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700"
                  >
                    {salesPics.map((pic) => (
                      <option key={pic} value={pic}>
                        {pic}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy uppercase text-[10px] tracking-wider">
                    {bi('Keamanan Kode Akses', 'Access Code Security')}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                    {bi('Tersimpan per ID Permintaan', 'Linked by Request ID')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {bi(
                    'Kode DEMOSDI### (berlaku 7 hari) terhubung langsung ke ID permintaan dan ID lead ini sehingga tetap terlihat setelah refresh halaman. Kode tidak pernah digandakan otomatis saat masih aktif dan tidak dapat dipakai lintas customer.',
                    'DEMOSDI### codes (valid 7 days) are strictly linked to this request ID and lead ID so they persist after page refresh. Active codes are reused without duplication and never cross between customers.'
                  )}
                </p>
              </div>
            </div>

            {/* Add Admin Note */}
            <form onSubmit={handleAddAdminNote} className="space-y-2">
              <label className="block text-xs font-bold text-navy">
                {bi('Tambah Catatan Admin', 'Add Admin Note')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={adminNoteInput}
                  onChange={(e) => setAdminNoteInput(e.target.value)}
                  placeholder={bi(
                    'Tulis catatan verifikasi atau instruksi tindak lanjut...',
                    'Write verification notes or follow-up instructions...'
                  )}
                  className="flex-1 min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-blue"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="min-h-[44px] px-4 rounded-lg bg-navy hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {bi('Simpan Catatan', 'Save Note')}
                </button>
              </div>
            </form>

            {/* View Access History: Codes + Sessions + Audit Trail */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-navy">
                  {bi(
                    'Riwayat Kode Akses, Sesi & Jejak Audit',
                    'Access Code History, Sessions & Audit Trail'
                  )}
                </div>
                {historyLoading && (
                  <span className="text-[11px] text-slate-400">
                    {bi('Memuat riwayat...', 'Loading history...')}
                  </span>
                )}
              </div>

              {/* Codes Issued Table */}
              {accessHistory && accessHistory.codes.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-navy">
                    {bi('Riwayat Penerbitan Kode', 'Code Issuance History')} (
                    {accessHistory.codes.length})
                  </div>
                  <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
                    {accessHistory.codes.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-navy">{c.id}</span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                                CODE_STATUS_BADGE_MAP[c.status]
                              }`}
                            >
                              {getCodeStatusLabel(c.status)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {bi('Terbit', 'Issued')}: {formatWib(c.issuedAt, lang)} ({c.issuedBy}) ·{' '}
                            {c.expiresAt
                              ? `${bi('Batas', 'Exp')}: ${formatWib(c.expiresAt, lang)}`
                              : bi('Aktif sampai digunakan', 'Active until redeemed')}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500 text-right">
                          {c.redeemedAt && (
                            <div className="text-emerald-700 font-semibold">
                              {bi('Diaktifkan', 'Redeemed')}: {formatWib(c.redeemedAt, lang)}
                            </div>
                          )}
                          {c.revokedAt && (
                            <div className="text-rose-600">
                              {bi('Dinonaktifkan', 'Revoked')}: {formatWib(c.revokedAt, lang)}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sessions History */}
              {accessHistory && accessHistory.sessions.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-navy">
                    {bi('Riwayat Sesi Demo', 'Demo Session History')} (
                    {accessHistory.sessions.length})
                  </div>
                  <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
                    {accessHistory.sessions.map((s) => (
                      <div
                        key={s.id}
                        className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-navy">{s.id}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                              {translateStatus(s.status)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {bi('Mulai', 'Started')}: {formatWib(s.startedAt, lang)} ·{' '}
                            {bi('Berakhir', 'Expires')}: {formatWib(s.expiresAt, lang)}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500 text-right">
                          <div className="font-semibold text-navy">
                            {s.accessCount}× {bi('akses', 'visits')}
                          </div>
                          {s.lastAccessedAt && (
                            <div>
                              {bi('Terakhir', 'Last')}: {formatWib(s.lastAccessedAt, lang)}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Marketing Assignment History */}
              {((accessHistory?.marketingAssignmentHistory ||
                selectedRequest.marketingAssignmentHistory ||
                []).length > 0) && (
                <div className="border border-indigo-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-indigo-50 border-b border-indigo-200 text-[11px] font-bold text-indigo-900">
                    {bi('Riwayat Penugasan & Pergantian Marketing', 'Marketing Assignment History')} (
                    {(accessHistory?.marketingAssignmentHistory ||
                      selectedRequest.marketingAssignmentHistory ||
                      []).length}
                    )
                  </div>
                  <div className="divide-y divide-indigo-100 max-h-44 overflow-y-auto">
                    {(accessHistory?.marketingAssignmentHistory ||
                      selectedRequest.marketingAssignmentHistory ||
                      []).map((h) => (
                      <div
                        key={h.id}
                        className="p-3 flex flex-wrap items-start justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="font-semibold text-navy">
                            {h.previousMarketingName
                              ? `${h.previousMarketingName} → ${h.newMarketingName}`
                              : h.newMarketingName}
                          </div>
                          {h.note && <div className="text-[11px] text-slate-600">{h.note}</div>}
                        </div>
                        <div className="text-right font-mono text-[10px] text-slate-500">
                          <div className="text-navy font-semibold">{h.actor}</div>
                          <div>{formatWib(h.timestamp, lang)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Marketing Follow-Up Notes */}
              {((accessHistory?.marketingFollowUpNotes ||
                selectedRequest.marketingFollowUpNotes ||
                []).length > 0) && (
                <div className="border border-blue-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-blue-50 border-b border-blue-200 text-[11px] font-bold text-navy">
                    {bi('Catatan Follow-up Marketing', 'Marketing Follow-Up Notes')} (
                    {(accessHistory?.marketingFollowUpNotes ||
                      selectedRequest.marketingFollowUpNotes ||
                      []).length}
                    )
                  </div>
                  <div className="divide-y divide-blue-100 max-h-48 overflow-y-auto">
                    {(accessHistory?.marketingFollowUpNotes ||
                      selectedRequest.marketingFollowUpNotes ||
                      []).map((n) => (
                      <div key={n.id} className="p-3 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-navy">
                            {n.authorName}{' '}
                            {n.authorRole && (
                              <span className="font-mono text-[10px] text-slate-500">
                                ({n.authorRole})
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {formatWib(n.date, lang)}
                          </span>
                        </div>
                        <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                          {n.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Approval & Audit Trail */}
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {(selectedRequest.approvalHistory || []).length === 0 ? (
                  <div className="p-4 text-xs text-slate-400 text-center">
                    {bi('Belum ada riwayat aksi.', 'No action history yet.')}
                  </div>
                ) : (
                  (selectedRequest.approvalHistory || []).map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-navy">{entry.action}</span>
                        {entry.note && (
                          <p className="text-slate-600 mt-0.5 leading-relaxed">{entry.note}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0 font-mono text-[10px] text-slate-400">
                        <div className="text-navy font-semibold">{entry.actor}</div>
                        <div>{formatWib(entry.timestamp, lang)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
