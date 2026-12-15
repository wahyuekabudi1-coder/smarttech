import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '../../lib/adminAuthClient';
import type {
  DemoAccessCodeRecord,
  DemoAccessCodeStatus,
  DemoAccessExtensionRecord,
  DemoAccessSessionRecord,
  DemoAccessStatus,
  DemoApprovalAuditEntry,
  DemoApprovalStatus,
  DemoLeadsAnalyticsSummary,
  DemoRegistrationRecord,
  LeadActivity,
  LeadNote,
  LeadStatus,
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
}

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
  manualWhatsAppNotice: string;
  isRegenerated: boolean;
}

interface AccessHistoryPayload {
  requestId: string;
  codes: Array<Omit<DemoAccessCodeRecord, 'codeHash' | 'codeSalt'>>;
  sessions: DemoAccessSessionRecord[];
  approvalHistory: DemoApprovalAuditEntry[];
  extensions: DemoAccessExtensionRecord[];
}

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

function formatWib(isoUtc?: string): string {
  if (!isoUtc) return '-';
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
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

function formatRemainingShort(ms: number, accessStatus: DemoAccessStatus): string {
  if (accessStatus === 'Not Granted') return 'Belum Diberikan';
  if (accessStatus === 'Awaiting Redemption') return 'Menunggu Aktivasi Kode';
  if (accessStatus === 'Revoked') return 'Dicabut';
  if (accessStatus === 'Expired' || ms <= 0) return 'Kedaluwarsa';
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}h ${hours}j tersisa`;
  if (hours > 0) return `${hours}j ${mins}m tersisa`;
  return `${Math.max(1, mins)}m tersisa`;
}

function buildFollowUpWhatsAppHref(reqItem: EnrichedApprovalRequest): string {
  let digits = (reqItem.whatsapp || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;

  let text = `Halo ${reqItem.fullName}, terima kasih telah mengajukan akses demo "${reqItem.demoName}" di Smart Tech Digital Indonesia (ID: ${reqItem.id}). Tim kami sedang meninjau pengajuan Anda.`;
  if (reqItem.accessStatus === 'Expiring Soon') {
    text = `Halo ${reqItem.fullName}, masa penggunaan demo "${reqItem.demoName}" Anda akan segera berakhir dalam waktu kurang dari 24 jam. Apakah demo tersebut sudah sesuai dengan kebutuhan bisnis ${reqItem.businessName}? Tim Smart Tech siap membantu diskusi fitur atau penawaran.`;
  } else if (reqItem.accessStatus === 'Expired') {
    text = `Halo ${reqItem.fullName}, masa penggunaan demo "${reqItem.demoName}" (${reqItem.id}) telah berakhir. Kami ingin menindaklanjuti apakah Anda tertarik melanjutkan pengembangan proyek ini bersama Smart Tech Digital Indonesia?`;
  } else if (reqItem.accessStatus === 'Awaiting Redemption') {
    text = `Halo ${reqItem.fullName}, pengajuan akses demo "${reqItem.demoName}" (${reqItem.id}) Anda telah disetujui. Silakan buka ${reqItem.demoUrl} dan masukkan kode akses khusus yang telah kami kirimkan untuk memulai masa penggunaan 7 × 24 jam.`;
  } else if (reqItem.approvalStatus === 'Rejected') {
    text = `Halo ${reqItem.fullName}, terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo (${reqItem.id}) belum dapat kami setujui. Silakan hubungi tim kami jika ingin berdiskusi lebih lanjut.`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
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
  const [data, setData] = useState<ApprovalListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTabId>('Pending Approval');
  const [search, setSearch] = useState('');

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
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [extendHours, setExtendHours] = useState(168);
  const [extendReason, setExtendReason] = useState('');
  const [revokeReason, setRevokeReason] = useState('');
  const [showExtendBox, setShowExtendBox] = useState(false);
  const [showRevokeBox, setShowRevokeBox] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const fetchApprovals = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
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
      const res = await adminFetch(`/api/admin/demo-approvals${qs ? `?${qs}` : ''}`);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setData(json.data);
        if (selectedRequest) {
          const updatedSel = (json.data.registrations || []).find(
            (r: EnrichedApprovalRequest) => r.id === selectedRequest.id
          );
          if (updatedSel) setSelectedRequest(updatedSel);
        }
      } else {
        showToast(json.error || 'Gagal memuat daftar pengajuan demo.', 'error');
      }
    } catch {
      showToast('Gagal terhubung ke server untuk memuat pengajuan demo.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, showToast]);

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
    fetchApprovals();
  }, [fetchApprovals]);

  useEffect(() => {
    if (selectedRequest?.id) {
      fetchAccessHistory(selectedRequest.id);
    } else {
      setAccessHistory(null);
    }
  }, [selectedRequest?.id, fetchAccessHistory]);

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
        showToast(`${reqItem.id} ditandai Under Review.`, 'info');
        if (onStatusChanged) onStatusChanged();
        await fetchApprovals();
        if (selectedRequest?.id === reqItem.id) await fetchAccessHistory(reqItem.id);
      } else {
        showToast(json.error || 'Gagal memperbarui status review.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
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
          manualWhatsAppNotice:
            json.manualWhatsAppNotice ||
            'Kode akses hanya ditampilkan satu kali demi keamanan. Salin atau klik Open WhatsApp untuk mengirimkannya.',
          isRegenerated: false,
        });
        showToast(
          `Pengajuan ${target.id} disetujui & kode akses unik berhasil diterbitkan.`,
          'success'
        );
        if (onStatusChanged) onStatusChanged();
        await fetchApprovals();
        if (selectedRequest?.id === target.id) await fetchAccessHistory(target.id);
      } else {
        showToast(json.error || 'Gagal menyetujui pengajuan demo.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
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
          manualWhatsAppNotice:
            json.manualWhatsAppNotice ||
            'Kode baru hanya ditampilkan satu kali demi keamanan. Kode lama yang belum dipakai otomatis dibatalkan.',
          isRegenerated: true,
        });
        showToast(`Kode akses baru untuk ${target.id} berhasil diterbitkan.`, 'success');
        if (onStatusChanged) onStatusChanged();
        await fetchApprovals();
        if (selectedRequest?.id === target.id) await fetchAccessHistory(target.id);
      } else {
        showToast(json.error || 'Gagal menerbitkan kode akses baru.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || actionBusy) return;
    if (rejectReason.trim().length < 5) {
      showToast('Alasan penolakan wajib diisi minimal 5 karakter.', 'error');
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
        showToast(`Pengajuan ${rejectTarget.id} telah ditolak dan tercatat di audit log.`, 'info');
        const rid = rejectTarget.id;
        setRejectTarget(null);
        setRejectReason('');
        if (onStatusChanged) onStatusChanged();
        await fetchApprovals();
        if (selectedRequest?.id === rid) await fetchAccessHistory(rid);
      } else {
        showToast(json.error || 'Gagal menolak pengajuan demo.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddAdminNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || actionBusy) return;
    if (adminNoteInput.trim().length < 2) {
      showToast('Catatan admin minimal 2 karakter.', 'error');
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
        showToast('Catatan admin berhasil ditambahkan.', 'success');
        setAdminNoteInput('');
        await fetchApprovals();
        await fetchAccessHistory(selectedRequest.id);
      } else {
        showToast(json.error || 'Gagal menyimpan catatan admin.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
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
        showToast(`Sales PIC diperbarui ke ${salesPic}.`, 'success');
        await fetchApprovals();
      } else {
        showToast(json.error || 'Gagal memperbarui Sales PIC.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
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
            note: `Tim Sales melakukan follow-up WhatsApp untuk demo "${reqItem.demoName}" (${reqItem.accessStatus}).`,
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(`Follow-up ${reqItem.fullName} dicatat sebagai Contacted.`, 'success');
        await fetchApprovals();
      } else {
        showToast(json.error || 'Gagal mencatat follow-up.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleExtendAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || actionBusy) return;
    if (extendReason.trim().length < 5) {
      showToast('Alasan perpanjangan wajib diisi minimal 5 karakter.', 'error');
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
        showToast(`Akses demo diperpanjang +${extendHours} jam.`, 'success');
        setExtendReason('');
        setShowExtendBox(false);
        await fetchApprovals();
        await fetchAccessHistory(selectedRequest.id);
      } else {
        showToast(json.error || 'Gagal memperpanjang akses.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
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
          body: JSON.stringify({ reason: revokeReason.trim() || 'Dicabut oleh Admin Smart Tech' }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast('Kode & sesi demo berhasil dicabut secara langsung.', 'info');
        setRevokeReason('');
        setShowRevokeBox(false);
        if (onStatusChanged) onStatusChanged();
        await fetchApprovals();
        await fetchAccessHistory(selectedRequest.id);
      } else {
        showToast(json.error || 'Gagal mencabut akses.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const analytics = data?.analytics;
  const rows = data?.registrations || [];
  const salesPics = data?.filterOptions?.salesPics || [
    'Tim Sales Smart Tech',
    'Raka Pratama (Account Executive)',
    'Nadia Kusuma (Sales Consultant)',
    'Aditya Pratama (Technical Lead)',
  ];

  const awaitingCount = rows.filter((r) => r.accessStatus === 'Awaiting Redemption').length;

  const filterTabs: Array<{ id: FilterTabId; label: string; count?: number }> = [
    { id: 'Pending Approval', label: 'Pending Approval', count: analytics?.pendingApprovalCount },
    {
      id: 'Awaiting Redemption',
      label: 'Awaiting Code',
      count: activeTab === 'Awaiting Redemption' ? awaitingCount : undefined,
    },
    { id: 'Active', label: 'Active (168h)', count: analytics?.activeDemoAccess },
    { id: 'Expiring Soon', label: 'Expiring ≤24h', count: analytics?.expiringWithin24Hours },
    { id: 'Expired', label: 'Expired', count: analytics?.expiredDemoAccess },
    { id: 'Approved', label: 'Approved', count: analytics?.approvedRequestsCount },
    { id: 'Rejected', label: 'Rejected', count: analytics?.rejectedRequestsCount },
    { id: 'all', label: 'Semua', count: analytics?.totalDemoRequests },
  ];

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
            Private Demo Access Governance
          </span>
          <h1 className="type-h2 font-extrabold text-navy mt-0.5">
            Demo Requests &amp; Access Codes
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Setujui pengajuan untuk menerbitkan kode akses unik (disimpan sebagai hash). Durasi 7 × 24 jam (168 jam) dimulai saat calon klien mengaktifkan kode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fetchApprovals()}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-navy text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">refresh</span>
            <span>Muat Ulang</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/demo-leads')}
            className="min-h-[44px] px-3.5 py-2 rounded-lg bg-navy hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">fact_check</span>
            <span>Sales Pipeline Demo Leads</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Pending Approval</div>
          <div className="type-metric-sm font-extrabold text-amber-600 mt-1">
            {analytics?.pendingApprovalCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Perlu tinjauan admin</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Approved</div>
          <div className="type-metric-sm font-extrabold text-emerald-600 mt-1">
            {analytics?.approvedRequestsCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Kode diterbitkan</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Active (168h)</div>
          <div className="type-metric-sm font-extrabold text-[#2F70F2] mt-1">
            {analytics?.activeDemoAccess ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Sedang digunakan</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Expiring ≤ 24h</div>
          <div className="type-metric-sm font-extrabold text-amber-700 mt-1">
            {analytics?.expiringWithin24Hours ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Prioritas follow-up WA</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Expired / Revoked</div>
          <div className="type-metric-sm font-extrabold text-slate-700 mt-1">
            {(analytics?.expiredDemoAccess ?? 0) + (analytics?.revokedDemoAccess ?? 0)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Follow-up konversi</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Rejected</div>
          <div className="type-metric-sm font-extrabold text-rose-600 mt-1">
            {analytics?.rejectedRequestsCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Tercatat dengan alasan</div>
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
                onClick={() => setActiveTab(tab.id)}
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

        <div className="relative">
          <span className="material-symbols-outlined text-slate-400 text-lg absolute left-3.5 top-1/2 -translate-y-1/2">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari berdasarkan nama, email, WhatsApp, Request ID (DREQ-...), bisnis, atau demo..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-navy outline-none focus:border-blue"
          />
        </div>
      </div>

      {/* Request List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <span className="material-symbols-outlined animate-spin text-blue text-2xl">
              progress_activity
            </span>
            <span>Memuat daftar pengajuan akses demo...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-300">inbox</span>
            <p className="text-sm font-semibold text-navy">
              Tidak ada pengajuan untuk filter &ldquo;{activeTab}&rdquo;
            </p>
            <p className="text-xs text-slate-500">
              Coba pilih tab status lain atau hapus kata kunci pencarian.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map((item) => {
              const approvalBadge =
                APPROVAL_BADGE_MAP[item.approvalStatus] ||
                'bg-slate-100 text-slate-700 border-slate-200';
              const accessBadge =
                ACCESS_BADGE_MAP[item.accessStatus] ||
                'bg-slate-100 text-slate-700 border-slate-200';
              const codeStatus: DemoAccessCodeStatus = item.codeStatus || 'Not Issued';
              const codeBadge =
                CODE_STATUS_BADGE_MAP[codeStatus] ||
                'bg-slate-100 text-slate-700 border-slate-200';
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
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${approvalBadge}`}
                      >
                        {item.approvalStatus}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${codeBadge}`}
                      >
                        Code: {codeStatus}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${accessBadge}`}
                      >
                        Akses: {item.accessStatus}
                      </span>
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
                      <span>Diajukan: {formatWib(item.registeredAt)}</span>
                      {item.codeIssuedAt && (
                        <span>
                          Kode terbit: <strong className="text-navy">{formatWib(item.codeIssuedAt)}</strong>
                        </span>
                      )}
                      {item.codeExpiresAt && codeStatus === 'Active' && (
                        <span className="text-indigo-700 font-medium">
                          Batas tukar kode: {formatWib(item.codeExpiresAt)}
                        </span>
                      )}
                      {item.codeRedeemedAt && (
                        <span className="text-emerald-700 font-medium">
                          Diaktifkan: {formatWib(item.codeRedeemedAt)} (
                          {formatRemainingShort(item.remainingMs, item.accessStatus)})
                        </span>
                      )}
                      {item.expiresAt && (
                        <span>
                          Berakhir: <strong className="text-navy">{formatWib(item.expiresAt)}</strong>
                        </span>
                      )}
                      {item.rejectionReason && (
                        <span className="text-rose-700">Alasan tolak: {item.rejectionReason}</span>
                      )}
                      <span>Sales PIC: {item.salesPic || 'Tim Sales Smart Tech'}</span>
                    </div>
                  </div>

                  {/* Quick Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isActionable && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmApproveTarget(item);
                            setApproveNote('');
                            setApproveCodeExpHours(0);
                          }}
                          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-base">vpn_key</span>
                          <span>Approve &amp; Issue Code</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectTarget(item);
                            setRejectReason('');
                          }}
                          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-base">cancel</span>
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {canRegenerateCode(item) && (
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
                        <span>Generate New Code</span>
                      </button>
                    )}

                    {needsFollowUp && (
                      <a
                        href={buildFollowUpWhatsAppHref(item)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-base">chat</span>
                        <span>Follow Up WA</span>
                      </a>
                    )}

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
                      <span>View Details</span>
                    </button>
                  </div>
                </div>
              );
            })}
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
                      ? 'New Access Code Issued'
                      : 'Request Approved & Code Issued'}
                  </span>
                </div>
                <h3 className="font-heading font-extrabold text-lg sm:text-xl mt-1">
                  Kode Akses Khusus — {issuedCodeModal.requestId}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {issuedCodeModal.fullName} ({issuedCodeModal.businessName}) · {issuedCodeModal.demoName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedCodeModal(null)}
                aria-label="Tutup modal kode akses"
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
                  <div className="font-bold">Ditampilkan Satu Kali Demi Keamanan</div>
                  <p>{issuedCodeModal.manualWhatsAppNotice}</p>
                </div>
              </div>

              {/* Plaintext Access Code Box */}
              <div className="rounded-2xl bg-[#F0F7FF] border-2 border-[#2F70F2]/30 p-4 sm:p-5 text-center space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Private Demo Access Code ({issuedCodeModal.codeId || 'CSPRNG'})
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.14em] text-[#171E24] select-all break-all">
                  {issuedCodeModal.accessCode}
                </div>
                <div className="text-[11px] text-slate-600">
                  Status kode:{' '}
                  <strong className="text-navy">
                    {issuedCodeModal.codeExpiresAt
                      ? `Batas tukar ${formatWib(issuedCodeModal.codeExpiresAt)}`
                      : 'Aktif sampai digunakan'}
                  </strong>{' '}
                  · Durasi <strong>7 × 24 jam (168 jam)</strong> dimulai saat kode diaktifkan.
                </div>
                <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(issuedCodeModal.accessCode);
                      if (ok) {
                        setCopiedCode(true);
                        showToast('Kode akses berhasil disalin!', 'success');
                        window.setTimeout(() => setCopiedCode(false), 3000);
                      }
                    }}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#171E24] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">
                      {copiedCode ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedCode ? 'Kode Tersalin!' : 'Copy Access Code'}</span>
                  </button>
                  <a
                    href={issuedCodeModal.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm"
                  >
                    <span className="material-symbols-outlined text-base">chat</span>
                    <span>Open WhatsApp ({issuedCodeModal.whatsapp})</span>
                  </a>
                </div>
              </div>

              {/* Prefilled WhatsApp Message Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-navy">
                    Template Pesan WhatsApp (Siap Kirim)
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(issuedCodeModal.whatsappMessage);
                      if (ok) {
                        setCopiedWaMsg(true);
                        showToast('Template pesan WhatsApp disalin!', 'success');
                        window.setTimeout(() => setCopiedWaMsg(false), 3000);
                      }
                    }}
                    className="text-xs font-semibold text-[#2F70F2] hover:underline inline-flex items-center gap-1 cursor-pointer min-h-[32px]"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {copiedWaMsg ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedWaMsg ? 'Pesan Tersalin' : 'Copy Pesan'}</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5 max-h-48 overflow-y-auto leading-relaxed">
                  {issuedCodeModal.whatsappMessage}
                </pre>
                <p className="text-[11px] text-slate-500">
                  Catatan: Sistem tidak mengirim pesan WhatsApp otomatis di latar belakang. Klik <strong>Open WhatsApp</strong> untuk mengirim kode langsung kepada calon klien.
                </p>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setIssuedCodeModal(null)}
                  className="min-h-[44px] px-5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-navy text-xs font-bold cursor-pointer"
                >
                  Selesai &amp; Tutup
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
                  Approve &amp; Terbitkan Kode Akses
                </span>
                <h3 className="font-heading font-bold text-lg text-navy mt-0.5">
                  Approve Request {confirmApproveTarget.id}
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
                Menyetujui pengajuan ini akan menghasilkan <strong>kode akses acak sekali pakai</strong> (disimpan sebagai hash). Durasi <strong>7 × 24 jam (168 jam)</strong> belum berjalan sampai calon klien menukarkan kode tersebut.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Masa Berlaku Penukaran Kode
              </label>
              <select
                value={approveCodeExpHours}
                onChange={(e) => setApproveCodeExpHours(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy outline-none focus:border-blue"
              >
                <option value={0}>Aktif sampai digunakan (Default — tidak kedaluwarsa sebelum diaktifkan)</option>
                <option value={24}>24 jam sejak diterbitkan (Opsional)</option>
                <option value={48}>48 jam (2 hari)</option>
                <option value={72}>72 jam (3 hari)</option>
                <option value={168}>168 jam (7 hari)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Catatan Admin (Opsional)
              </label>
              <textarea
                rows={2}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="Contoh: Prospek terverifikasi, kirim kode via WA segera..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-blue"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmApproveTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleApproveSubmit}
                disabled={actionBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {actionBusy ? 'Menerbitkan Kode...' : 'Setujui & Generate Kode Akses'}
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
                  Regenerate Private Code
                </span>
                <h3 className="font-heading font-bold text-lg text-navy mt-0.5">
                  Generate New Code — {regenTarget.id}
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
                Menerbitkan kode baru akan <strong>membatalkan seluruh kode lama</strong> yang belum digunakan untuk pengajuan ini.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Masa Berlaku Penukaran Kode Baru
              </label>
              <select
                value={regenCodeExpHours}
                onChange={(e) => setRegenCodeExpHours(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy outline-none focus:border-blue"
              >
                <option value={0}>Aktif sampai digunakan (Default — tidak kedaluwarsa sebelum diaktifkan)</option>
                <option value={24}>24 jam sejak diterbitkan (Opsional)</option>
                <option value={48}>48 jam (2 hari)</option>
                <option value={72}>72 jam (3 hari)</option>
                <option value={168}>168 jam (7 hari)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={regenNote}
                onChange={(e) => setRegenNote(e.target.value)}
                placeholder="Contoh: Kode sebelumnya kedaluwarsa sebelum dibuka klien"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-blue"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRegenTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRegenerateSubmit}
                disabled={actionBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {actionBusy ? 'Membuat Kode Baru...' : 'Terbitkan Kode Baru'}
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
                  Penolakan Pengajuan
                </span>
                <h3 className="font-heading font-bold text-lg text-navy mt-0.5">
                  Reject Request {rejectTarget.id}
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
              Menolak pengajuan dari <strong>{rejectTarget.fullName}</strong> (
              {rejectTarget.businessName}). Tidak ada kode akses yang diterbitkan.
            </p>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Alasan Penolakan <span className="text-red-500">*</span> (min. 5 karakter)
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Data perusahaan/kontak tidak valid atau di luar cakupan layanan."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {actionBusy ? 'Menyimpan...' : 'Tolak Pengajuan'}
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
                    {selectedRequest.approvalStatus}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                      CODE_STATUS_BADGE_MAP[selectedRequest.codeStatus || 'Not Issued']
                    }`}
                  >
                    Code: {selectedRequest.codeStatus || 'Not Issued'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                      ACCESS_BADGE_MAP[selectedRequest.accessStatus]
                    }`}
                  >
                    Akses: {selectedRequest.accessStatus}
                  </span>
                </div>
                <h2 className="font-heading font-extrabold text-lg sm:text-xl text-navy">
                  {selectedRequest.fullName} — {selectedRequest.businessName}
                </h2>
                <p className="text-xs text-slate-500">
                  Demo: <strong className="text-navy">{selectedRequest.demoName}</strong> ·
                  Layanan: {selectedRequest.selectedService}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                aria-label="Tutup detail pengajuan"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-navy hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Primary Governance Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {(selectedRequest.approvalStatus === 'Pending Approval' ||
                selectedRequest.approvalStatus === 'Under Review') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmApproveTarget(selectedRequest);
                      setApproveNote('');
                      setApproveCodeExpHours(0);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">vpn_key</span>
                    <span>Approve Request</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(selectedRequest);
                      setRejectReason('');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">cancel</span>
                    <span>Reject Request</span>
                  </button>
                  {selectedRequest.approvalStatus === 'Pending Approval' && (
                    <button
                      type="button"
                      onClick={() => handleMarkUnderReview(selectedRequest)}
                      disabled={actionBusy}
                      className="min-h-[44px] px-3.5 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-base">fact_check</span>
                      <span>Mark Under Review</span>
                    </button>
                  )}
                </>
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
                  <span>Generate New Code</span>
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
                  <span>Extend Demo Duration</span>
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
                    <span>Revoke Access</span>
                  </button>
                )}

              <a
                href={buildFollowUpWhatsAppHref(selectedRequest)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-base">chat</span>
                <span>Open WhatsApp</span>
              </a>

              {(selectedRequest.accessStatus === 'Expiring Soon' ||
                selectedRequest.accessStatus === 'Expired') && (
                <button
                  type="button"
                  onClick={() => handleMarkContacted(selectedRequest)}
                  disabled={actionBusy}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">task_alt</span>
                  <span>Tandai Sudah Follow Up</span>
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
                <span>CRM Lead ({selectedRequest.leadId})</span>
              </button>
            </div>

            {/* Extend Access Inline Form */}
            {showExtendBox && (
              <form
                onSubmit={handleExtendAccess}
                className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3"
              >
                <div className="text-xs font-bold text-navy">Perpanjang Durasi Demo</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Durasi Tambahan
                    </label>
                    <select
                      value={extendHours}
                      onChange={(e) => setExtendHours(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy"
                    >
                      <option value={24}>+24 jam (1 hari)</option>
                      <option value={72}>+72 jam (3 hari)</option>
                      <option value={168}>+168 jam (7 hari)</option>
                      <option value={336}>+336 jam (14 hari)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Alasan Perpanjangan *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={extendReason}
                      onChange={(e) => setExtendReason(e.target.value)}
                      placeholder="Contoh: Presentasi internal manajemen klien minggu depan"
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
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="min-h-[40px] px-4 rounded-lg bg-[#2F70F2] text-white text-xs font-bold cursor-pointer"
                  >
                    Simpan Perpanjangan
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
                  Cabut Kode &amp; Akses Demo (Segera Nonaktif)
                </div>
                <input
                  type="text"
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder="Alasan pencabutan akses (opsional)..."
                  className="w-full min-h-[42px] px-3 rounded-lg border border-rose-300 bg-white text-xs text-navy"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRevokeBox(false)}
                    className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="min-h-[40px] px-4 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Konfirmasi Cabut Akses
                  </button>
                </div>
              </form>
            )}

            {/* Complete Details Grid (All Required Metadata) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-navy uppercase text-[10px] tracking-wider">
                  Data Calon Klien
                </div>
                <div className="space-y-1.5">
                  <div>
                    <span className="text-slate-500">Nama:</span>{' '}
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
                    <span className="text-slate-500">Bisnis:</span>{' '}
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
                    <span className="text-slate-500">Sales Pipeline:</span>{' '}
                    <strong className="text-navy">{selectedRequest.pipelineStatus}</strong>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-navy uppercase text-[10px] tracking-wider">
                  Lifecycle Kode &amp; Sesi Demo
                </div>
                <div className="space-y-1.5">
                  <div>
                    <span className="text-slate-500">Diajukan:</span>{' '}
                    <strong className="text-navy">{formatWib(selectedRequest.registeredAt)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Disetujui:</span>{' '}
                    <strong className="text-navy">
                      {selectedRequest.approvedAt
                        ? `${formatWib(selectedRequest.approvedAt)} (${selectedRequest.approvedBy || 'Admin'})`
                        : 'Belum disetujui'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Code Issued At:</span>{' '}
                    <strong className="text-navy">{formatWib(selectedRequest.codeIssuedAt)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Code Expiration:</span>{' '}
                    <strong className="text-navy">
                      {selectedRequest.codeExpiresAt
                        ? formatWib(selectedRequest.codeExpiresAt)
                        : selectedRequest.codeIssuedAt
                        ? 'Aktif sampai digunakan'
                        : '-'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Code Redeemed At:</span>{' '}
                    <strong className="text-emerald-700">
                      {formatWib(selectedRequest.codeRedeemedAt)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Demo Started At:</span>{' '}
                    <strong className="text-navy">
                      {formatWib(selectedRequest.demoAccessStartedAt || selectedRequest.grantedAt)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Demo Expires At:</span>{' '}
                    <strong className="text-navy">{formatWib(selectedRequest.expiresAt)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Remaining Duration:</span>{' '}
                    <strong className="text-[#2F70F2]">
                      {formatRemainingShort(
                        selectedRequest.remainingMs,
                        selectedRequest.accessStatus
                      )}
                    </strong>
                  </div>
                  {selectedRequest.rejectionReason && (
                    <div className="text-rose-700 pt-1">
                      <strong>Alasan Penolakan:</strong> {selectedRequest.rejectionReason}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sales PIC & Notification Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="block font-bold text-navy uppercase text-[10px] tracking-wider">
                  Assign Sales PIC
                </label>
                <select
                  value={selectedRequest.salesPic || 'Tim Sales Smart Tech'}
                  onChange={(e) => handleAssignSales(selectedRequest.id, e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-navy"
                >
                  {salesPics.map((pic) => (
                    <option key={pic} value={pic}>
                      {pic}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy uppercase text-[10px] tracking-wider">
                    Keamanan Kode Akses
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                    Hash-Only Storage
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Kode akses plaintext tidak pernah disimpan di database. Jika calon klien kehilangan kode sebelum diaktifkan, gunakan tombol <strong>Generate New Code</strong>.
                </p>
              </div>
            </div>

            {/* Add Admin Note */}
            <form onSubmit={handleAddAdminNote} className="space-y-2">
              <label className="block text-xs font-bold text-navy">Tambah Catatan Admin</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={adminNoteInput}
                  onChange={(e) => setAdminNoteInput(e.target.value)}
                  placeholder="Tulis catatan verifikasi atau instruksi follow-up..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-xs text-navy outline-none focus:border-blue"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="min-h-[44px] px-4 rounded-lg bg-navy hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                >
                  Simpan Catatan
                </button>
              </div>
            </form>

            {/* View Access History: Codes + Sessions + Audit Trail */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-navy">
                  Riwayat Kode Akses, Sesi &amp; Audit Trail
                </div>
                {historyLoading && (
                  <span className="text-[11px] text-slate-400">Memuat riwayat...</span>
                )}
              </div>

              {/* Codes Issued Table */}
              {accessHistory && accessHistory.codes.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-navy">
                    Riwayat Penerbitan Kode ({accessHistory.codes.length})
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
                              {c.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Terbit: {formatWib(c.issuedAt)} ({c.issuedBy}) ·{' '}
                            {c.expiresAt ? `Exp: ${formatWib(c.expiresAt)}` : 'Aktif sampai digunakan'}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500 text-right">
                          {c.redeemedAt && (
                            <div className="text-emerald-700 font-semibold">
                              Redeemed: {formatWib(c.redeemedAt)}
                            </div>
                          )}
                          {c.revokedAt && (
                            <div className="text-rose-600">
                              Nonaktif: {formatWib(c.revokedAt)}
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
                    Riwayat Sesi Demo ({accessHistory.sessions.length})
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
                              {s.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Mulai: {formatWib(s.startedAt)} · Berakhir: {formatWib(s.expiresAt)}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500 text-right">
                          <div className="font-semibold text-navy">{s.accessCount}× akses</div>
                          {s.lastAccessedAt && <div>Terakhir: {formatWib(s.lastAccessedAt)}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Approval & Audit Trail */}
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {(selectedRequest.approvalHistory || []).length === 0 ? (
                  <div className="p-4 text-xs text-slate-400 text-center">
                    Belum ada riwayat aksi.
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
                        <div>{formatWib(entry.timestamp)}</div>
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
