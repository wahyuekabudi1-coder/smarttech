import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  History,
  KeyRound,
  MessageCircle,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { adminFetch, getAdminUser, isSuperAdminUser, type AdminUserInfo } from '../../lib/adminAuthClient';
import {
  buildDemoCodeWhatsAppMessage,
  buildValidatedWhatsAppUrl,
} from '../../lib/demoRequestWhatsApp';
import { DEMO_LIST } from '../../data/demoWebsites';
import type { AdminNotification, DemoAccessAuditLogRecord } from '../../types';

export type DemoAccessHubTab = 'requests' | 'codes' | 'generate' | 'notifications';

interface DemoAccessAdminHubProps {
  initialTab?: DemoAccessHubTab;
  adminUser?: AdminUserInfo | null;
  onNavigate?: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onStatusChanged?: () => void;
}

interface DemoRequestItem {
  id: string;
  fullName: string;
  email: string;
  whatsapp: string;
  businessName?: string;
  demoId?: string;
  demoName: string;
  demoSlug: string;
  demoUrl?: string;
  registeredAt: string;
  approvalStatus: string;
  accessStatus?: string;
  codeStatus?: string;
  customerNotes?: string;
  rejectionReason?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  activeQuickCode?: string;
  activeQuickCodeExpiresAt?: string;
  activeQuickCodeStatus?: string;
}

interface DemoCodeItem {
  id: string;
  code: string;
  sourceType: string;
  generationSource: 'CUSTOMER_REQUEST' | 'ADMIN_DIRECT';
  status: string;
  displayStatus: string;
  customerName?: string;
  customerEmail?: string;
  customerWhatsapp?: string;
  customerBusiness?: string;
  demoCategory?: string;
  demoCategoryLabel?: string;
  demoRequestId?: string;
  createdAt: string;
  expiresAt?: string;
  usageCount: number;
  lastUsedAt?: string;
  notes?: string;
  createdByEmail?: string;
  revokedAt?: string;
  revokedReason?: string;
}

interface DemoCodeSummary {
  total: number;
  active: number;
  customerRequest: number;
  adminDirect: number;
  expired: number;
  revoked: number;
}

interface DemoProductOption {
  slug: string;
  name: string;
  category: string;
}

type PrimaryRequestStatus = 'Pending' | 'Approved' | 'Rejected';

function toPrimaryStatus(raw?: string): PrimaryRequestStatus {
  const s = String(raw || '').toLowerCase();
  if (s.includes('approve')) return 'Approved';
  if (s.includes('reject')) return 'Rejected';
  return 'Pending';
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildSafeWaBundle(params: {
  fullName?: string;
  whatsapp?: string;
  demoLabel?: string;
  code?: string;
}): { message: string; url: string; error?: string } {
  const fullName = String(params.fullName || '').trim();
  const demoLabel = String(params.demoLabel || '').trim();
  const code = String(params.code || '').trim();
  if (!fullName || !demoLabel || !code) {
    return { message: '', url: '', error: 'Data pelanggan atau produk demo belum lengkap.' };
  }
  try {
    const message = buildDemoCodeWhatsAppMessage({
      fullName,
      demoCategoryLabel: demoLabel,
      accessCode: code,
      websiteUrl: 'https://www.smarttech.id/',
    });
    if (!params.whatsapp) {
      return { message, url: '', error: 'Nomor WhatsApp pelanggan belum tersedia.' };
    }
    const wa = buildValidatedWhatsAppUrl({
      whatsapp: params.whatsapp,
      fullName,
      demoCategoryLabel: demoLabel,
      message,
      requireCategory: true,
    });
    return wa.valid
      ? { message, url: wa.waUrl }
      : { message, url: '', error: wa.error };
  } catch (err: any) {
    return { message: '', url: '', error: err?.message || 'Gagal menyiapkan pesan WhatsApp.' };
  }
}

export const DemoAccessAdminHub: React.FC<DemoAccessAdminHubProps> = ({
  initialTab = 'requests',
  adminUser,
  onNavigate,
  onToast,
  onStatusChanged,
}) => {
  const currentUser = adminUser || getAdminUser();
  const canDirectGenerate = isSuperAdminUser(currentUser);

  const [activeTab, setActiveTab] = useState<DemoAccessHubTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // --- Shared Product Catalog ---
  const [demoProducts, setDemoProducts] = useState<DemoProductOption[]>(() =>
    DEMO_LIST.map((d) => ({ slug: d.slug, name: d.businessName || d.categoryTitle, category: d.categoryTitle }))
  );

  // --- Tab 1: Demo Requests ---
  const [requests, setRequests] = useState<DemoRequestItem[]>([]);
  const [reqLoading, setReqLoading] = useState(false);
  const [reqStatusFilter, setReqStatusFilter] = useState<'ALL' | PrimaryRequestStatus>('ALL');
  const [reqSearch, setReqSearch] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<DemoRequestItem | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [actionBusy, setActionBusy] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [resetPendingTarget, setResetPendingTarget] = useState<DemoRequestItem | null>(null);
  const [resetPendingReason, setResetPendingReason] = useState('');
  const [approvalResult, setApprovalResult] = useState<{
    requestId: string;
    code: string;
    expiresAt?: string;
    whatsappMessage: string;
    whatsappUrl: string;
    whatsappError?: string;
    alreadyApproved?: boolean;
  } | null>(null);

  // --- Tab 2: Demo Codes ---
  const [codes, setCodes] = useState<DemoCodeItem[]>([]);
  const [codeSummary, setCodeSummary] = useState<DemoCodeSummary>({
    total: 0,
    active: 0,
    customerRequest: 0,
    adminDirect: 0,
    expired: 0,
    revoked: 0,
  });
  const [codesLoading, setCodesLoading] = useState(false);
  const [codeSearch, setCodeSearch] = useState('');
  const [codeSourceFilter, setCodeSourceFilter] = useState<'ALL' | 'CUSTOMER_REQUEST' | 'ADMIN_DIRECT'>('ALL');
  const [codeStatusFilter, setCodeStatusFilter] = useState<'ALL' | 'ACTIVE' | 'EXPIRED' | 'REVOKED'>('ALL');
  const [codeProductFilter, setCodeProductFilter] = useState('ALL');
  const [codeDateFrom, setCodeDateFrom] = useState('');
  const [codeDateTo, setCodeDateTo] = useState('');
  const [historyModal, setHistoryModal] = useState<{
    code: string;
    loading: boolean;
    record?: DemoCodeItem;
    items: DemoAccessAuditLogRecord[];
  } | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<DemoCodeItem | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  // --- Tab 3: Admin Direct Generate ---
  const [genEmail, setGenEmail] = useState('');
  const [genSlug, setGenSlug] = useState('');
  const [genName, setGenName] = useState('');
  const [genWhatsapp, setGenWhatsapp] = useState('');
  const [genCompany, setGenCompany] = useState('');
  const [genDays, setGenDays] = useState(7);
  const [genNotes, setGenNotes] = useState('');
  const [genSubmitting, setGenSubmitting] = useState(false);
  const [genResult, setGenResult] = useState<{
    code: string;
    customerEmail: string;
    demoCategoryLabel: string;
    expiresAt: string;
    accessUrl: string;
    whatsappMessage?: string;
    whatsappUrl?: string;
  } | null>(null);

  // --- Tab 4: Demo Notifications (strictly demo_pending_approval only) ---
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (text: string, key: string, label = 'Disalin') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast(label, 'Teks berhasil disalin ke clipboard.', 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onToast('Gagal Menyalin', 'Salin teks secara manual.', 'error');
    }
  };

  const switchTab = (tab: DemoAccessHubTab) => {
    setActiveTab(tab);
    const routeMap: Record<DemoAccessHubTab, string> = {
      requests: '/admin/demo-approvals',
      codes: '/admin/demo-codes',
      generate: '/admin/demo-generate',
      notifications: '/admin/demo-notifications',
    };
    if (onNavigate) onNavigate(routeMap[tab]);
  };

  const fetchDemoProducts = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/demos');
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
        setDemoProducts(
          json.data.map((d: any) => ({
            slug: String(d.slug),
            name: String(d.name || d.slug),
            category: String(d.category || 'Demo'),
          }))
        );
      }
    } catch {
      // Keep fallback DEMO_LIST catalog
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    setReqLoading(true);
    try {
      const params = new URLSearchParams({ includeDetails: '1', limit: '200' });
      const res = await adminFetch(`/api/admin/demo-approvals?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json?.success) {
        const list: DemoRequestItem[] = json.data?.registrations || [];
        setRequests(list);
        setPendingCount(Number(json.pendingCount ?? list.filter((r) => toPrimaryStatus(r.approvalStatus) === 'Pending').length));
      } else {
        onToast('Gagal Memuat Request', json?.error || 'Tidak dapat memuat daftar permintaan demo.', 'error');
      }
    } catch {
      onToast('Koneksi Gagal', 'Gagal memuat data permintaan demo.', 'error');
    } finally {
      setReqLoading(false);
    }
  }, [onToast]);

  const fetchCodes = useCallback(async () => {
    setCodesLoading(true);
    try {
      const params = new URLSearchParams();
      if (codeSearch.trim()) params.set('search', codeSearch.trim());
      if (codeSourceFilter !== 'ALL') params.set('sourceType', codeSourceFilter);
      if (codeStatusFilter !== 'ALL') params.set('status', codeStatusFilter);
      if (codeProductFilter !== 'ALL') params.set('category', codeProductFilter);
      if (codeDateFrom) params.set('dateFrom', codeDateFrom);
      if (codeDateTo) params.set('dateTo', codeDateTo);
      const res = await adminFetch(`/api/admin/demo-codes?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json?.success) {
        setCodes(json.data?.items || []);
        if (json.data?.summary) {
          setCodeSummary({
            total: Number(json.data.summary.total || 0),
            active: Number(json.data.summary.active || 0),
            customerRequest: Number(json.data.summary.customerRequest || 0),
            adminDirect: Number(json.data.summary.adminDirect || 0),
            expired: Number(json.data.summary.expired || 0),
            revoked: Number(json.data.summary.revoked || 0),
          });
        }
      } else {
        onToast('Gagal Memuat Kode', json?.error || 'Tidak dapat memuat daftar kode demo.', 'error');
      }
    } catch {
      onToast('Koneksi Gagal', 'Gagal memuat database kode demo.', 'error');
    } finally {
      setCodesLoading(false);
    }
  }, [codeDateFrom, codeDateTo, codeProductFilter, codeSearch, codeSourceFilter, codeStatusFilter, onToast]);

  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await adminFetch('/api/admin/demo-notifications?limit=50');
      const json = await res.json();
      if (res.ok && json?.success) {
        setNotifications(json.data || []);
        setUnreadNotifCount(Number(json.unreadCount || 0));
        if (typeof json.pendingCount === 'number') setPendingCount(json.pendingCount);
      }
    } catch {
      // silent
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDemoProducts();
    fetchNotifications();
  }, [fetchDemoProducts, fetchNotifications]);

  useEffect(() => {
    if (activeTab === 'requests') fetchRequests();
    else if (activeTab === 'codes') fetchCodes();
    else if (activeTab === 'notifications') fetchNotifications();
  }, [activeTab, fetchCodes, fetchNotifications, fetchRequests]);

  const filteredRequests = useMemo(() => {
    const q = reqSearch.trim().toLowerCase();
    return requests.filter((r) => {
      const primary = toPrimaryStatus(r.approvalStatus);
      if (reqStatusFilter !== 'ALL' && primary !== reqStatusFilter) return false;
      if (q) {
        const hay = `${r.fullName} ${r.email} ${r.whatsapp} ${r.businessName || ''} ${r.demoName} ${r.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, reqSearch, reqStatusFilter]);

  const canResetRequest = (item: DemoRequestItem): boolean => {
    if (!canDirectGenerate) return false;
    const primary = toPrimaryStatus(item.approvalStatus);
    const codeStat = String(item.activeQuickCodeStatus || '').toUpperCase();
    return (
      primary === 'Approved' ||
      (Boolean(item.accessStatus) && item.accessStatus !== 'Not Granted') ||
      codeStat === 'ACTIVE' ||
      item.codeStatus === 'Active' ||
      item.codeStatus === 'Redeemed'
    );
  };

  const handleOpenRequest = (item: DemoRequestItem) => {
    setSelectedRequest(item);
    setShowRejectInput(false);
    setRejectReason('');
    const codeStat = String(item.activeQuickCodeStatus || '').toUpperCase();
    if (item.activeQuickCode && codeStat !== 'REVOKED' && codeStat !== 'USED') {
      const wa = buildSafeWaBundle({
        fullName: item.fullName,
        whatsapp: item.whatsapp,
        demoLabel: item.demoName,
        code: item.activeQuickCode,
      });
      setApprovalResult({
        requestId: item.id,
        code: item.activeQuickCode,
        expiresAt: item.activeQuickCodeExpiresAt,
        whatsappMessage: wa.message,
        whatsappUrl: wa.url,
        whatsappError: wa.error,
        alreadyApproved: true,
      });
    } else {
      setApprovalResult(null);
    }
  };

  const handleApproveAndGenerate = async (item: DemoRequestItem) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(`/api/admin/demo-approvals/${encodeURIComponent(item.id)}/confirm-and-generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        onToast('Gagal Menyetujui', json?.error || 'Tidak dapat menyetujui permintaan demo.', 'error');
        return;
      }

      setApprovalResult({
        requestId: item.id,
        code: json.code,
        expiresAt: json.expiresAt,
        whatsappMessage: json.whatsappMessage || '',
        whatsappUrl: json.whatsappUrl || '',
        whatsappError: json.whatsappError,
        alreadyApproved: Boolean(json.alreadyApproved),
      });

      if (json.data) {
        setSelectedRequest(json.data);
      }
      onToast(
        json.alreadyApproved ? 'Kode Aktif Tersedia' : 'Request Disetujui',
        json.message || `Kode demo ${json.code} berhasil dibuat.`,
        'success'
      );
      await Promise.all([fetchRequests(), fetchNotifications()]);
      onStatusChanged?.();
    } catch {
      onToast('Koneksi Gagal', 'Gagal memproses persetujuan request.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectRequest = async (item: DemoRequestItem) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await adminFetch(`/api/admin/demo-approvals/${encodeURIComponent(item.id)}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason.trim() || 'Permintaan belum dapat disetujui saat ini.' }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        onToast('Gagal Menolak', json?.error || 'Tidak dapat menolak permintaan demo.', 'error');
        return;
      }
      onToast('Request Ditolak', 'Permintaan demo telah ditandai sebagai Rejected.', 'info');
      setShowRejectInput(false);
      setRejectReason('');
      setSelectedRequest((prev) =>
        prev && prev.id === item.id ? { ...prev, approvalStatus: 'Rejected', rejectionReason: rejectReason.trim() } : prev
      );
      await Promise.all([fetchRequests(), fetchNotifications()]);
      onStatusChanged?.();
    } catch {
      onToast('Koneksi Gagal', 'Gagal menolak permintaan demo.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmResetToPending = async () => {
    if (!resetPendingTarget || actionBusy) return;
    const target = resetPendingTarget;
    setActionBusy(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(target.id)}/reset-to-pending`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: resetPendingReason.trim() || undefined }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        onToast(
          'Gagal Reset Status',
          json?.error || 'Tidak dapat mengembalikan permohonan ke Pending Approval.',
          'error'
        );
        return;
      }

      const revokedCodesCount =
        (Array.isArray(json.revokedOwnerCodes) ? json.revokedOwnerCodes.length : 0) +
        (Array.isArray(json.revokedAccessCodeIds) ? json.revokedAccessCodeIds.length : 0);
      const revokedSessionsCount = Array.isArray(json.revokedSessionIds)
        ? json.revokedSessionIds.length
        : 0;

      setResetPendingTarget(null);
      setResetPendingReason('');
      if (approvalResult && approvalResult.requestId === target.id) {
        setApprovalResult(null);
      }
      if (selectedRequest && selectedRequest.id === target.id) {
        setSelectedRequest(
          json.data || {
            ...selectedRequest,
            approvalStatus: 'Pending Approval',
            accessStatus: 'Not Granted',
            codeStatus: 'Not Issued',
            activeQuickCode: undefined,
            activeQuickCodeExpiresAt: undefined,
            activeQuickCodeStatus: undefined,
            approvedAt: undefined,
            approvedBy: undefined,
          }
        );
      }
      onToast(
        'Status Dikembalikan ke Pending',
        `Permohonan ${target.fullName} kembali ke Pending Approval (${revokedCodesCount} kode & ${revokedSessionsCount} sesi dicabut). Tidak ada notifikasi yang dikirim.`,
        'success'
      );
      await Promise.all([fetchRequests(), fetchNotifications(), fetchCodes()]);
      onStatusChanged?.();
    } catch {
      onToast('Koneksi Gagal', 'Gagal menghubungi server saat mereset status permohonan.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDirectGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (genSubmitting) return;
    if (!genEmail.trim() || !genSlug) {
      onToast('Data Belum Lengkap', 'Email pelanggan dan produk demo wajib dipilih.', 'error');
      return;
    }
    setGenSubmitting(true);
    setGenResult(null);
    try {
      const res = await adminFetch('/api/admin/demo-codes/generate-direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: genEmail.trim(),
          demoSlug: genSlug,
          customerName: genName.trim() || undefined,
          customerWhatsapp: genWhatsapp.trim() || undefined,
          customerBusiness: genCompany.trim() || undefined,
          validityDays: genDays,
          notes: genNotes.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        onToast('Gagal Membuat Kode', json?.error || 'Tidak dapat menerbitkan kode demo.', 'error');
        return;
      }
      setGenResult({
        code: json.data.code,
        customerEmail: json.data.customerEmail || genEmail.trim(),
        demoCategoryLabel: json.data.demoCategoryLabel || genSlug,
        expiresAt: json.data.expiresAt,
        accessUrl: json.data.accessUrl || 'https://www.smarttech.id/demo-access',
        whatsappMessage: json.data.whatsappMessage,
        whatsappUrl: json.data.whatsappUrl,
      });
      onToast('Kode Demo Dibuat', `Kode ${json.data.code} siap digunakan di halaman Demo Access.`, 'success');
      fetchCodes();
    } catch {
      onToast('Koneksi Gagal', 'Gagal menghubungi server untuk membuat kode demo.', 'error');
    } finally {
      setGenSubmitting(false);
    }
  };

  const handleOpenHistory = async (item: DemoCodeItem) => {
    setHistoryModal({ code: item.code, loading: true, record: item, items: [] });
    try {
      const res = await adminFetch(`/api/admin/demo-codes/${encodeURIComponent(item.code)}/history`);
      const json = await res.json();
      if (res.ok && json?.success) {
        setHistoryModal({
          code: item.code,
          loading: false,
          record: json.data?.record || item,
          items: json.data?.history || [],
        });
      } else {
        setHistoryModal({ code: item.code, loading: false, record: item, items: [] });
        onToast('Gagal Memuat Riwayat', json?.error || 'Riwayat penggunaan tidak tersedia.', 'error');
      }
    } catch {
      setHistoryModal({ code: item.code, loading: false, record: item, items: [] });
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    try {
      const res = await adminFetch(`/api/admin/demo-codes/${encodeURIComponent(revokeTarget.code)}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: revokeReason.trim() || 'Dicabut oleh Admin' }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        onToast('Kode Dicabut', `Kode ${revokeTarget.code} tidak lagi dapat digunakan.`, 'success');
        setRevokeTarget(null);
        setRevokeReason('');
        fetchCodes();
      } else {
        onToast('Gagal Mencabut', json?.error || 'Tidak dapat mencabut kode demo.', 'error');
      }
    } catch {
      onToast('Koneksi Gagal', 'Gagal menghubungi server.', 'error');
    }
  };

  const handleMarkNotifRead = async (id?: string) => {
    try {
      await adminFetch('/api/admin/demo-notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      await fetchNotifications();
      onStatusChanged?.();
    } catch {
      // ignore
    }
  };

  const handleReviewFromNotif = async (notif: AdminNotification) => {
    if (!notif.read) {
      await handleMarkNotifRead(notif.id);
    }
    switchTab('requests');
    if (requests.length === 0) {
      await fetchRequests();
    }
    const target = requests.find((r) => r.id === notif.requestId);
    if (target) {
      handleOpenRequest(target);
    } else if (notif.requestId) {
      const res = await adminFetch('/api/admin/demo-approvals?includeDetails=1&limit=200');
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data?.registrations)) {
        const list: DemoRequestItem[] = json.data.registrations;
        setRequests(list);
        const found = list.find((r) => r.id === notif.requestId);
        if (found) handleOpenRequest(found);
      }
    }
  };

  const tabs: Array<{ id: DemoAccessHubTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'requests',
      label: 'Demo Requests',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      id: 'codes',
      label: 'Demo Codes',
      icon: <KeyRound className="w-4 h-4" />,
    },
    {
      id: 'generate',
      label: 'Admin Generate',
      icon: <PlusCircle className="w-4 h-4" />,
    },
    {
      id: 'notifications',
      label: 'Demo Notifications',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadNotifCount > 0 ? unreadNotifCount : undefined,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold tracking-[0.16em] text-[#2F70F2] uppercase">
            PT. SmartTech Digital Indonesia · THE NEXT INTELLIGENCE
          </div>
          <h1 className="text-2xl font-extrabold text-[#171E24] tracking-tight mt-0.5">
            Demo Access Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Satu database kode terpusat untuk Customer Request dan Admin Direct Generation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeTab === 'requests') fetchRequests();
            else if (activeTab === 'codes') fetchCodes();
            else if (activeTab === 'notifications') fetchNotifications();
          }}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* 4-Section Navigation Tabs */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl min-w-max">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F2A56] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F2A56] hover:bg-slate-100'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active ? 'bg-[#00D2D3] text-[#0F2A56]' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: DEMO REQUESTS */}
      {activeTab === 'requests' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReqStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    reqStatusFilter === st
                      ? 'bg-[#2F70F2] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'ALL' ? `Semua (${requests.length})` : st}
                  {st === 'Pending' && pendingCount > 0 ? ` (${pendingCount})` : ''}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={reqSearch}
                onChange={(e) => setReqSearch(e.target.value)}
                placeholder="Cari nama, email, produk..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-[#2F70F2] outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Email & WhatsApp</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Demo Product</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reqLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Memuat daftar permintaan demo...
                    </td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Belum ada permintaan demo yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((item) => {
                    const primary = toPrimaryStatus(item.approvalStatus);
                    const isPending = primary === 'Pending';
                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleOpenRequest(item)}
                        className={`cursor-pointer transition ${
                          isPending
                            ? 'bg-amber-50/40 hover:bg-amber-50'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-[#171E24] flex items-center gap-2">
                            {isPending && <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />}
                            <span>{item.fullName}</span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">{item.id}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-slate-800">{item.email}</div>
                          <div className="text-slate-500 mt-0.5">{item.whatsapp}</div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">{item.businessName || '—'}</td>
                        <td className="px-4 py-3.5 font-semibold text-[#0F2A56]">{item.demoName}</td>
                        <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap">
                          {formatDateTime(item.registeredAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              primary === 'Approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : primary === 'Rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {primary}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canResetRequest(item) && (
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setResetPendingTarget(item);
                                  setResetPendingReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 text-amber-900 border border-amber-300 font-semibold transition cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reset Approval to Pending</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenRequest(item);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#2F70F2]/10 hover:bg-[#2F70F2] text-[#2F70F2] hover:text-white font-semibold transition cursor-pointer"
                            >
                              {isPending ? 'Review' : 'Detail'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DEMO CODES (CENTRALIZED DATABASE) */}
      {activeTab === 'codes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Codes', value: codeSummary.total, cls: 'text-[#0F2A56]' },
              { label: 'Active', value: codeSummary.active, cls: 'text-emerald-700' },
              { label: 'Customer Request', value: codeSummary.customerRequest, cls: 'text-[#2F70F2]' },
              { label: 'Admin Direct', value: codeSummary.adminDirect, cls: 'text-indigo-700' },
              { label: 'Expired', value: codeSummary.expired, cls: 'text-amber-700' },
              { label: 'Revoked', value: codeSummary.revoked, cls: 'text-rose-700' },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-xl border border-slate-200 px-4 py-3">
                <div className="text-[11px] font-semibold text-slate-500">{s.label}</div>
                <div className={`text-xl font-extrabold tabular-nums mt-0.5 ${s.cls}`}>{s.value}</div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={codeSearch}
                  onChange={(e) => setCodeSearch(e.target.value)}
                  placeholder="Cari kode atau email pelanggan..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-[#2F70F2] outline-none"
                />
              </div>
              <select
                value={codeSourceFilter}
                onChange={(e) => setCodeSourceFilter(e.target.value as any)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white outline-none"
              >
                <option value="ALL">Semua Sumber</option>
                <option value="CUSTOMER_REQUEST">CUSTOMER_REQUEST</option>
                <option value="ADMIN_DIRECT">ADMIN_DIRECT</option>
              </select>
              <select
                value={codeStatusFilter}
                onChange={(e) => setCodeStatusFilter(e.target.value as any)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white outline-none"
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="REVOKED">REVOKED</option>
              </select>
              <select
                value={codeProductFilter}
                onChange={(e) => setCodeProductFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white outline-none"
              >
                <option value="ALL">Semua Produk</option>
                {demoProducts.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={codeDateFrom}
                  onChange={(e) => setCodeDateFrom(e.target.value)}
                  title="Dari tanggal"
                  className="w-1/2 px-2 py-2 text-[11px] rounded-xl border border-slate-200 outline-none"
                />
                <input
                  type="date"
                  value={codeDateTo}
                  onChange={(e) => setCodeDateTo(e.target.value)}
                  title="Sampai tanggal"
                  className="w-1/2 px-2 py-2 text-[11px] rounded-xl border border-slate-200 outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Access Code</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Demo Product</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Expires</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {codesLoading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                        Memuat kode demo...
                      </td>
                    </tr>
                  ) : codes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                        Tidak ada kode demo yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    codes.map((c) => {
                      const isActive = c.displayStatus === 'ACTIVE';
                      const wa = buildSafeWaBundle({
                        fullName: c.customerName,
                        whatsapp: c.customerWhatsapp,
                        demoLabel: c.demoCategoryLabel || c.demoCategory,
                        code: c.code,
                      });
                      return (
                        <tr key={c.id || c.code} className="hover:bg-slate-50">
                          <td className="px-4 py-3.5 font-mono font-bold text-[#0F2A56] whitespace-nowrap">
                            {c.code}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-[#171E24]">{c.customerName || '—'}</div>
                            <div className="text-[11px] text-slate-500">{c.customerEmail || '—'}</div>
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-800">
                            {c.demoCategoryLabel || c.demoCategory || '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide ${
                                c.generationSource === 'ADMIN_DIRECT'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-blue-100 text-[#2F70F2]'
                              }`}
                            >
                              {c.generationSource}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums text-slate-700">
                            <div className="font-bold">{c.usageCount || 0}×</div>
                            {c.lastUsedAt && (
                              <div className="text-[10px] text-slate-400">{formatDateTime(c.lastUsedAt)}</div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap">
                            {formatDateTime(c.expiresAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : c.displayStatus === 'REVOKED'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {c.displayStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(c.code, `code-${c.code}`, 'Kode Disalin')}
                                title="Copy Code"
                                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                              >
                                {copiedKey === `code-${c.code}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenHistory(c)}
                                title="Usage History"
                                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                              {wa.url && isActive && (
                                <a
                                  href={wa.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Send via WhatsApp"
                                  className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-700"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                              )}
                              {canDirectGenerate && isActive && (
                                <button
                                  type="button"
                                  onClick={() => setRevokeTarget(c)}
                                  title="Revoke Code"
                                  className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 cursor-pointer"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ADMIN DIRECT GENERATE */}
      {activeTab === 'generate' && (
        <div className="max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
          {!canDirectGenerate ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-amber-900">Khusus Main Admin (SUPER_ADMIN)</h2>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                  Pembuatan kode demo secara langsung tanpa permintaan pelanggan hanya diizinkan untuk akun Main Admin.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h2 className="text-lg font-extrabold text-[#171E24]">Generate Direct Demo Code</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Kode dibuat langsung ke database terpusat dengan sumber <span className="font-mono font-bold">ADMIN_DIRECT</span>. Tidak membuat Pending Request dan tidak memicu notifikasi request.
                </p>
              </div>

              <form onSubmit={handleDirectGenerate} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#171E24] mb-1.5">
                      Customer Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={genEmail}
                      onChange={(e) => setGenEmail(e.target.value)}
                      placeholder="customer@company.com"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#171E24] mb-1.5">
                      Demo Product <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={genSlug}
                      onChange={(e) => setGenSlug(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:border-[#2F70F2] outline-none"
                    >
                      <option value="">-- Pilih Produk Demo --</option>
                      {demoProducts.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Customer Name <span className="text-slate-400 font-normal">(opsional)</span>
                    </label>
                    <input
                      type="text"
                      value={genName}
                      onChange={(e) => setGenName(e.target.value)}
                      placeholder="Budi Santoso"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      WhatsApp <span className="text-slate-400 font-normal">(opsional)</span>
                    </label>
                    <input
                      type="tel"
                      value={genWhatsapp}
                      onChange={(e) => setGenWhatsapp(e.target.value)}
                      placeholder="081234567890"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Masa Berlaku (Hari)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={genDays}
                      onChange={(e) => setGenDays(Math.max(1, Math.min(90, Number(e.target.value) || 7)))}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Company / Notes <span className="text-slate-400 font-normal">(opsional)</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={genCompany}
                      onChange={(e) => setGenCompany(e.target.value)}
                      placeholder="Nama Perusahaan"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#2F70F2] outline-none"
                    />
                    <input
                      type="text"
                      value={genNotes}
                      onChange={(e) => setGenNotes(e.target.value)}
                      placeholder="Catatan internal"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={genSubmitting}
                  className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#193F7D] disabled:bg-slate-300 text-white text-xs font-extrabold tracking-wider uppercase cursor-pointer transition"
                >
                  {genSubmitting ? 'Generating...' : 'GENERATE DEMO CODE'}
                </button>
              </form>

              {genResult && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Kode Demo Langsung Berhasil Diterbitkan</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-emerald-200 rounded-xl px-4 py-3">
                    <div>
                      <div className="text-[11px] text-slate-500 font-semibold">Access Code (ADMIN_DIRECT)</div>
                      <div className="text-2xl font-mono font-extrabold tracking-[0.14em] text-[#0F2A56]">
                        {genResult.code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(genResult.code, 'gen-code', 'Kode Disalin')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Code</span>
                    </button>
                  </div>
                  <div className="text-xs text-emerald-900 space-y-1">
                    <div><strong>Email:</strong> {genResult.customerEmail}</div>
                    <div><strong>Produk:</strong> {genResult.demoCategoryLabel}</div>
                    <div><strong>Berlaku Hingga:</strong> {formatDateTime(genResult.expiresAt)}</div>
                    <div><strong>Halaman Akses:</strong> {genResult.accessUrl}</div>
                  </div>
                  {genResult.whatsappUrl && (
                    <a
                      href={genResult.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Kirim via WhatsApp</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: DEMO NOTIFICATIONS (STRICTLY demo_pending_approval ONLY) */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#171E24]">New Demo Request Notifications</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hanya menampilkan notifikasi permintaan demo baru dari pelanggan ({pendingCount} menunggu persetujuan).
              </p>
            </div>
            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={() => handleMarkNotifRead()}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Tandai Semua Dibaca
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {notifLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Memuat notifikasi demo...</div>
            ) : notifications.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Belum ada notifikasi permintaan demo baru.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    !n.read ? 'bg-amber-50/50' : 'bg-white'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {!n.read && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                      <span className="text-sm font-bold text-[#171E24]">{n.title}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(n.createdAt)}
                      </span>
                      {n.demoName && <span className="font-semibold text-[#0F2A56]">{n.demoName}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkNotifRead(n.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleReviewFromNotif(n)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold cursor-pointer"
                    >
                      Review Request
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* REQUEST DETAIL & APPROVAL DRAWER MODAL */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !actionBusy && setSelectedRequest(null)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 sticky top-0 bg-white">
              <div>
                <div className="text-[11px] font-mono text-slate-400">{selectedRequest.id}</div>
                <h3 className="text-base font-extrabold text-[#171E24]">{selectedRequest.fullName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-100">
                <div>
                  <div className="text-slate-400 font-semibold">Email</div>
                  <div className="font-bold text-slate-800 mt-0.5 break-all">{selectedRequest.email}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold">WhatsApp</div>
                  <div className="font-bold text-slate-800 mt-0.5">{selectedRequest.whatsapp}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold">Company Name</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{selectedRequest.businessName || '—'}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold">Requested Demo Product</div>
                  <div className="font-bold text-[#0F2A56] mt-0.5">{selectedRequest.demoName}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold">Submission Date</div>
                  <div className="text-slate-700 mt-0.5">{formatDateTime(selectedRequest.registeredAt)}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold">Status</div>
                  <div className="font-bold text-slate-900 mt-0.5">{toPrimaryStatus(selectedRequest.approvalStatus)}</div>
                </div>
                {selectedRequest.customerNotes && (
                  <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                    <div className="text-slate-400 font-semibold">Additional Information</div>
                    <div className="text-slate-700 mt-0.5 whitespace-pre-line">{selectedRequest.customerNotes}</div>
                  </div>
                )}
              </div>

              {toPrimaryStatus(selectedRequest.approvalStatus) === 'Pending' && canDirectGenerate && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleApproveAndGenerate(selectedRequest)}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-extrabold tracking-wide uppercase cursor-pointer transition"
                    >
                      {actionBusy ? 'Processing...' : 'APPROVE & GENERATE CODE'}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setShowRejectInput((v) => !v)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 font-extrabold tracking-wide uppercase cursor-pointer transition"
                    >
                      REJECT REQUEST
                    </button>
                  </div>

                  {showRejectInput && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 space-y-2.5">
                      <textarea
                        rows={2}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Alasan penolakan (opsional)"
                        className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs outline-none"
                      />
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleRejectRequest(selectedRequest)}
                        className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                      >
                        Konfirmasi Penolakan
                      </button>
                    </div>
                  )}
                </div>
              )}

              {canResetRequest(selectedRequest) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="text-[11px] text-amber-950 leading-relaxed">
                    <div className="font-bold">Kembalikan ke Pending Approval (Super Admin)</div>
                    <div>
                      Mencabut kode lama & sesi aktif tanpa menghapus data customer atau riwayat audit.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      setResetPendingTarget(selectedRequest);
                      setResetPendingReason('');
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Approval to Pending</span>
                  </button>
                </div>
              )}

              {approvalResult && approvalResult.requestId === selectedRequest.id && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold text-emerald-700 uppercase">
                        {approvalResult.alreadyApproved ? 'Linked Demo Code' : 'Generated Demo Code'}
                      </div>
                      <div className="text-xl font-mono font-extrabold tracking-[0.14em] text-[#0F2A56]">
                        {approvalResult.code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(approvalResult.code, 'modal-code', 'Kode Disalin')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>

                  {approvalResult.whatsappMessage && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-emerald-900">
                        Official WhatsApp Confirmation Preview:
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs bg-white border border-emerald-200 rounded-xl p-3 text-slate-800 leading-relaxed">
                        {approvalResult.whatsappMessage}
                      </pre>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(approvalResult.whatsappMessage, 'modal-wa', 'Pesan WhatsApp Disalin')
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Pesan</span>
                        </button>
                        {approvalResult.whatsappUrl ? (
                          <a
                            href={approvalResult.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>Open WhatsApp</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          approvalResult.whatsappError && (
                            <span className="text-[11px] text-rose-700 self-center">{approvalResult.whatsappError}</span>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* USAGE HISTORY MODAL */}
      {historyModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setHistoryModal(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Usage History</div>
                <div className="text-base font-mono font-extrabold text-[#0F2A56]">{historyModal.code}</div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              {historyModal.loading ? (
                <div className="py-6 text-center text-slate-500">Memuat riwayat penggunaan...</div>
              ) : historyModal.items.length === 0 ? (
                <div className="py-6 text-center text-slate-500">
                  Belum ada log penggunaan tercatat untuk kode ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {historyModal.items.map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-800">
                          {log.verificationStatus} {log.reason ? `· ${log.reason}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {log.demoSlug || '—'} {log.customerEmail ? `· ${log.customerEmail}` : ''}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 whitespace-nowrap">
                        {formatDateTime(log.accessedAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REVOKE CONFIRM MODAL */}
      {revokeTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setRevokeTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-sm font-extrabold text-[#171E24]">Cabut Kode Demo</h3>
              <p className="text-xs text-slate-600 mt-1">
                Kode <span className="font-mono font-bold text-[#0F2A56]">{revokeTarget.code}</span> tidak akan bisa dipakai lagi setelah dicabut.
              </p>
            </div>
            <input
              type="text"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Alasan pencabutan (opsional)"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmRevoke}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white cursor-pointer"
              >
                Cabut Kode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET APPROVAL TO PENDING CONFIRM MODAL (SUPER ADMIN ONLY) */}
      {resetPendingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => {
            if (!actionBusy) setResetPendingTarget(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-amber-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Khusus Super Admin
                </div>
                <h3 className="text-base font-extrabold text-[#171E24] mt-0.5">
                  Reset Approval to Pending
                </h3>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setResetPendingTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-slate-800 space-y-1.5">
              <div className="font-bold text-[#0F2A56]">
                {resetPendingTarget.fullName} — {resetPendingTarget.businessName || '—'}
              </div>
              <div className="font-mono text-[11px] text-slate-600">
                ID: {resetPendingTarget.id} · {resetPendingTarget.demoName}
              </div>
              {resetPendingTarget.activeQuickCode && (
                <div className="font-mono text-[11px] text-amber-900">
                  Kode terkait: <strong>{resetPendingTarget.activeQuickCode}</strong>
                </div>
              )}
              <ul className="list-disc pl-4 space-y-1 pt-1 text-[11px] text-slate-700">
                <li>Status kembali ke Pending Approval, Akses: Not Granted, Kode: Not Issued.</li>
                <li>Kode lama (termasuk owner_demo_codes) dan sesi aktif dicabut agar tidak dapat digunakan lagi.</li>
                <li>Data customer & riwayat audit tetap utuh. Tidak ada email atau pesan WhatsApp yang dikirim.</li>
                <li>Approval baru nanti akan membuat kode baru dan menghitung durasi sejak aktivasi baru.</li>
              </ul>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alasan Reset (opsional)
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={resetPendingReason}
                onChange={(e) => setResetPendingReason(e.target.value)}
                placeholder="Contoh: Mengembalikan permohonan ke Pending agar dapat disetujui ulang besok."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setResetPendingTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmResetToPending}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
              >
                {actionBusy ? 'Memproses Reset...' : 'Konfirmasi Reset ke Pending'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
