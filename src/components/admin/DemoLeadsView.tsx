import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '../../lib/adminAuthClient';
import type {
  DemoAccessStatus,
  DemoApprovalStatus,
  DemoLeadsAnalyticsSummary,
  DemoRegistrationRecord,
  DemoSalesPipelineStatus,
  LeadActivity,
  LeadNote,
  LeadStatus,
} from '../../types';

interface DemoLeadsViewProps {
  onNavigate: (path: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type EnrichedDemoRegistration = DemoRegistrationRecord & {
  remainingMs: number;
  leadStatus: LeadStatus;
  notesCount: number;
  totalDemosAccessed: number;
  leadNotes: LeadNote[];
  leadActivities: LeadActivity[];
};

interface DemoLeadsPayload {
  registrations: EnrichedDemoRegistration[];
  analytics: DemoLeadsAnalyticsSummary;
  filterOptions: {
    demos: Array<{ id: string; name: string; slug: string }>;
    categories: string[];
    services: string[];
    salesPics: string[];
  };
}

export const SALES_PIPELINE_STAGES: DemoSalesPipelineStatus[] = [
  'New Demo Request',
  'Demo Access Granted',
  'Demo Viewed',
  'Follow-up Required',
  'Contacted',
  'Interested',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Converted / Won',
  'Lost / Not Interested',
];

export const ACCESS_STATUS_OPTIONS: DemoAccessStatus[] = [
  'Not Granted',
  'Awaiting Redemption',
  'Active',
  'Expiring Soon',
  'Expired',
  'Revoked',
  'Extended',
];

const ACCESS_BADGE_MAP: Record<DemoAccessStatus, string> = {
  'Not Granted': 'bg-slate-100 text-slate-600 border-slate-200',
  'Awaiting Redemption': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Extended: 'bg-blue-50 text-[#2F70F2] border-blue-200',
  'Expiring Soon': 'bg-amber-50 text-amber-800 border-amber-300',
  Expired: 'bg-red-50 text-red-700 border-red-200',
  Revoked: 'bg-slate-200 text-slate-700 border-slate-300',
};

const APPROVAL_BADGE_MAP: Record<DemoApprovalStatus, string> = {
  'Pending Approval': 'bg-amber-50 text-amber-800 border-amber-300',
  'Under Review': 'bg-blue-50 text-[#2F70F2] border-blue-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

const PIPELINE_BADGE_MAP: Record<string, string> = {
  'New Demo Request': 'bg-slate-50 text-slate-700 border-slate-200',
  'Demo Access Granted': 'bg-blue-50 text-[#2F70F2] border-blue-200',
  'Demo Viewed': 'bg-cyan-50 text-cyan-800 border-cyan-200',
  'Follow-up Required': 'bg-amber-50 text-amber-800 border-amber-300',
  Contacted: 'bg-sky-50 text-sky-700 border-sky-200',
  Interested: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Qualified: 'bg-violet-50 text-violet-700 border-violet-200',
  'Proposal Sent': 'bg-purple-50 text-purple-700 border-purple-200',
  Negotiation: 'bg-orange-50 text-orange-800 border-orange-200',
  'Converted / Won': 'bg-emerald-50 text-emerald-700 border-emerald-300',
  'Lost / Not Interested': 'bg-slate-100 text-slate-500 border-slate-200',
};

export function buildExpiringSoonWhatsAppMessage(fullName: string): string {
  return `Halo ${fullName}, terima kasih telah mencoba demo website dari Smart Tech Digital Indonesia. Kami ingin mengetahui apakah demo yang Anda lihat sudah sesuai dengan kebutuhan bisnis Anda. Jika ada fitur atau penyesuaian yang ingin dibahas, tim kami siap membantu.`;
}

export function buildExpiredWhatsAppMessage(fullName: string): string {
  return `Halo ${fullName}, masa akses demo Smart Tech yang sebelumnya kami berikan telah berakhir. Kami ingin menindaklanjuti apakah Anda tertarik melanjutkan pengembangan website/aplikasi tersebut untuk bisnis Anda. Jika berkenan, kami dapat membantu memberikan penawaran dan konsultasi lebih lanjut.`;
}

function buildWhatsAppHref(rawPhone: string, message: string): string {
  let digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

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
  if (accessStatus === 'Not Granted') return 'Menunggu Persetujuan';
  if (accessStatus === 'Awaiting Redemption') return 'Menunggu Aktivasi Kode';
  if (accessStatus === 'Revoked') return 'Dicabut Admin';
  if (accessStatus === 'Expired' || ms <= 0) return 'Kedaluwarsa';
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}h ${hours}j tersisa`;
  if (hours > 0) return `${hours}j ${mins}m tersisa`;
  return `${Math.max(1, mins)}m tersisa`;
}

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const DemoLeadsView: React.FC<DemoLeadsViewProps> = ({
  onNavigate,
  showToast,
}) => {
  const [data, setData] = useState<DemoLeadsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // 6 Required Filters + Search
  const [search, setSearch] = useState('');
  const [demoId, setDemoId] = useState('all');
  const [selectedService, setSelectedService] = useState('all');
  const [salesPicFilter, setSalesPicFilter] = useState('all');
  const [accessStatusFilter, setAccessStatusFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Active interactive drawers/panels
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [noteTarget, setNoteTarget] = useState<{ requestId: string; leadId: string; name: string } | null>(null);
  const [noteContent, setNoteContent] = useState('');
  const [noteType, setNoteType] = useState<'WhatsApp' | 'Email' | 'Telepon' | 'Catatan'>('WhatsApp');
  const [savingNote, setSavingNote] = useState(false);

  // Extension form state
  const [extendTarget, setExtendTarget] = useState<EnrichedDemoRegistration | null>(null);
  const [extendHours, setExtendHours] = useState<number>(168);
  const [extendReason, setExtendReason] = useState('');
  const [extending, setExtending] = useState(false);

  // Revoke form state
  const [revokeTarget, setRevokeTarget] = useState<EnrichedDemoRegistration | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (demoId !== 'all') params.set('demoId', demoId);
    if (selectedService !== 'all') params.set('selectedService', selectedService);
    if (salesPicFilter !== 'all') params.set('salesPic', salesPicFilter);
    if (accessStatusFilter !== 'all') params.set('accessStatus', accessStatusFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    return params.toString();
  }, [
    search,
    demoId,
    selectedService,
    salesPicFilter,
    accessStatusFilter,
    statusFilter,
    dateFrom,
    dateTo,
  ]);

  const fetchDemoLeads = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString();
      const res = await adminFetch(`/api/admin/demo-leads${qs ? `?${qs}` : ''}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setData(json.data);
      } else {
        showToast(json.error || 'Gagal memuat data Demo Leads.', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat memuat Demo Leads.', 'error');
    } finally {
      setLoading(false);
    }
  }, [buildQueryString, showToast]);

  useEffect(() => {
    fetchDemoLeads();
  }, [fetchDemoLeads]);

  const handlePipelineChange = async (requestId: string, nextStatus: DemoSalesPipelineStatus) => {
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(requestId)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(`Sales Pipeline diperbarui ke "${nextStatus}".`, 'success');
        fetchDemoLeads();
      } else {
        showToast(json.error || 'Gagal memperbarui pipeline.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    }
  };

  const handleAssignSales = async (requestId: string, nextSalesPic: string) => {
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(requestId)}/assign-sales`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ salesPic: nextSalesPic }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(json.message || 'Sales PIC berhasil diperbarui.', 'success');
        fetchDemoLeads();
      } else {
        showToast(json.error || 'Gagal menetapkan Sales PIC.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    }
  };

  const handleMarkContacted = async (row: EnrichedDemoRegistration) => {
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(row.id)}/mark-contacted`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            note: `Sales telah menghubungi ${row.fullName} terkait demo "${row.demoName}".`,
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(`${row.fullName} ditandai sebagai Contacted.`, 'success');
        fetchDemoLeads();
      } else {
        showToast(json.error || 'Gagal memperbarui status follow-up.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    }
  };

  const handleCreateProposal = async (row: EnrichedDemoRegistration) => {
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(row.id)}/create-proposal`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );
      const json = await res.json();
      if (res.ok && json.success && json.data?.proposal?.id) {
        showToast(`Proposal ${json.data.proposal.id} berhasil dibuat!`, 'success');
        onNavigate(`/admin/proposals/${json.data.proposal.id}`);
      } else {
        showToast(json.error || 'Gagal membuat proposal.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTarget || noteContent.trim().length < 2) {
      showToast('Catatan follow-up minimal 2 karakter.', 'error');
      return;
    }
    setSavingNote(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(noteTarget.requestId)}/notes`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: noteContent.trim(), type: noteType }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast('Catatan follow-up berhasil disimpan ke CRM.', 'success');
        setNoteTarget(null);
        setNoteContent('');
        fetchDemoLeads();
      } else {
        showToast(json.error || 'Gagal menyimpan catatan.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleSubmitExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendTarget) return;
    if (extendReason.trim().length < 5) {
      showToast('Alasan perpanjangan wajib diisi (minimal 5 karakter).', 'error');
      return;
    }
    setExtending(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(extendTarget.id)}/extend`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            addedHours: extendHours,
            reason: extendReason.trim(),
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(json.message || 'Masa akses demo berhasil diperpanjang.', 'success');
        setExtendTarget(null);
        setExtendReason('');
        setExtendHours(168);
        fetchDemoLeads();
      } else {
        showToast(json.error || 'Gagal memperpanjang masa akses.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setExtending(false);
    }
  };

  const handleSubmitRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const res = await adminFetch(
        `/api/admin/demo-leads/${encodeURIComponent(revokeTarget.id)}/revoke`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: revokeReason.trim() || 'Dicabut oleh Admin Smart Tech',
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(`Akses demo ${revokeTarget.id} telah dicabut.`, 'success');
        setRevokeTarget(null);
        setRevokeReason('');
        fetchDemoLeads();
      } else {
        showToast(json.error || 'Gagal mencabut akses demo.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setRevoking(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const qs = buildQueryString();
      const res = await adminFetch(`/api/admin/demo-leads/export${qs ? `?${qs}` : ''}`);
      if (!res.ok) {
        showToast('Gagal mengekspor CSV Demo Leads.', 'error');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smarttech-demo-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Export CSV Demo Leads berhasil diunduh.', 'success');
    } catch {
      showToast('Terjadi kesalahan saat ekspor CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setDemoId('all');
    setSelectedService('all');
    setSalesPicFilter('all');
    setAccessStatusFilter('all');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const analytics = data?.analytics;
  const registrations = data?.registrations || [];
  const salesPicOptions = data?.filterOptions.salesPics || ['Tim Sales Smart Tech'];
  const topDemos = (analytics?.registrationsByDemo || [])
    .filter((d) => d.visitors > 0 || d.registrations > 0)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2F70F2] mb-1">
            <span className="w-2 h-2 rounded-full bg-[#00D2D3]" />
            7-Day Access Control &amp; Sales Acquisition Pipeline
          </div>
          <h1 className="type-h2 font-extrabold text-[#171E24]">
            Demo Leads &amp; Sales Follow-Up
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pantau masa berlaku akses demo 168 jam (WIB), status follow-up Sales, perpanjangan akses, dan konversi klien.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onNavigate('/admin/demo-approvals')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-sm font-semibold text-amber-900 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base text-amber-700">verified_user</span>
            <span>Demo Approvals</span>
            {(analytics?.pendingApprovalCount ?? 0) > 0 && (
              <span className="ml-0.5 px-2 py-0.5 rounded-full bg-amber-600 text-white text-[11px] font-bold">
                {analytics?.pendingApprovalCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/demos')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#171E24] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base text-[#2F70F2]">share</span>
            Manage &amp; Share Demos
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">download</span>
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* 11-KPI Summary Dashboard (Access Lifecycle + Sales Pipeline) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Demo Requests</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-[#171E24]">
            {analytics?.totalDemoRequests ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {analytics?.totalUniqueLeads ?? 0} unique leads
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase">Active Demo Access</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-emerald-600">
            {analytics?.activeDemoAccess ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Dalam masa 168 jam</div>
        </div>

        <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-4">
          <div className="text-[11px] font-semibold text-amber-800 uppercase">Expiring &le; 24 Hours</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-amber-700">
            {analytics?.expiringWithin24Hours ?? 0}
          </div>
          <div className="text-[11px] text-amber-700/80 mt-0.5">Segera follow up</div>
        </div>

        <div className="bg-red-50/50 rounded-2xl border border-red-200 p-4">
          <div className="text-[11px] font-semibold text-red-700 uppercase">Expired Demo Access</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-red-600">
            {analytics?.expiredDemoAccess ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Melewati 168 jam</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Demo Viewed</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-[#2F70F2]">
            {analytics?.totalDemoViewed ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Sudah dibuka klien</div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 p-4">
          <div className="text-[11px] font-semibold text-amber-700 uppercase">Follow-up Required</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-amber-600">
            {analytics?.followUpRequired ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Menunggu tindakan Sales</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Leads Contacted</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-sky-600">
            {analytics?.leadsContacted ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Sudah dihubungi</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Interested Leads</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-indigo-600">
            {analytics?.interestedLeads ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Berminat &amp; Qualified</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Proposals Sent</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-purple-600">
            {analytics?.proposalsSent ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Penawaran dikirim</div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase">Converted Clients</div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-emerald-600">
            {analytics?.convertedClients ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Won / Klien Baru</div>
        </div>

        <div className="bg-[#171E24] text-white rounded-2xl p-4 sm:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-[#00D2D3] uppercase">
                Sales Conversion Rate
              </div>
              <div className="mt-1 type-metric-sm font-extrabold text-white">
                {analytics?.conversionRate ?? 0}%
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Top Demo: {analytics?.topDemo?.demoName || 'Belum ada data'}
              </div>
            </div>
            <span className="material-symbols-outlined text-3xl text-[#00D2D3]/70">
              trending_up
            </span>
          </div>
        </div>
      </div>

      {/* Per-Demo Performance Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-bold text-[#171E24] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#2F70F2] text-lg">bar_chart</span>
            Performa per Demo Website (Daya Tarik &amp; Konversi)
          </h2>
          <span className="text-xs text-slate-500">
            Zona waktu tampilan: Asia/Jakarta (WIB)
          </span>
        </div>

        {topDemos.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            Belum ada pengajuan akses demo. Bagikan link demo dari menu Demo Management untuk mulai mengakuisisi prospek.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 uppercase tracking-wider">
                  <th className="py-2 pr-3 font-semibold">Demo Website</th>
                  <th className="py-2 px-3 font-semibold text-right">Visitors</th>
                  <th className="py-2 px-3 font-semibold text-right">Requests</th>
                  <th className="py-2 px-3 font-semibold text-right">Viewed</th>
                  <th className="py-2 px-3 font-semibold text-right">Active</th>
                  <th className="py-2 px-3 font-semibold text-right">Expired</th>
                  <th className="py-2 px-3 font-semibold text-right">Converted</th>
                  <th className="py-2 pl-3 font-semibold text-right">Conv. Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topDemos.map((d) => (
                  <tr key={d.demoId}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#171E24]">{d.demoName}</div>
                      <div className="text-[11px] text-slate-400">
                        {d.demoId} · /demo/{d.demoSlug}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{d.visitors}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#2F70F2]">
                      {d.registrations}
                    </td>
                    <td className="py-2.5 px-3 text-right text-cyan-700 font-semibold">
                      {d.viewedCount}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-600 font-semibold">
                      {d.activeCount}
                    </td>
                    <td className="py-2.5 px-3 text-right text-red-600 font-semibold">
                      {d.expiredCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                      {d.convertedCount}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-bold text-[#171E24]">
                      {d.conversionRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6-Dimensional Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Request ID, Nama, Email, WhatsApp, Bisnis..."
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#171E24] focus:border-[#2F70F2] outline-none"
          />

          <select
            value={demoId}
            onChange={(e) => setDemoId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#171E24] outline-none"
          >
            <option value="all">Semua Demo Website</option>
            {(data?.filterOptions.demos || []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.id} — {d.name}
              </option>
            ))}
          </select>

          <select
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#171E24] outline-none"
          >
            <option value="all">Semua Layanan</option>
            {[
              'Website Development',
              'Mobile Application Development',
              'E-Commerce Website',
              'Custom Web Application',
              'Digital Marketing',
              'Other',
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={salesPicFilter}
            onChange={(e) => setSalesPicFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#171E24] outline-none"
          >
            <option value="all">Semua Sales PIC</option>
            {salesPicOptions.map((pic) => (
              <option key={pic} value={pic}>
                {pic}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={accessStatusFilter}
            onChange={(e) => setAccessStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#171E24] outline-none"
          >
            <option value="all">Semua Status Akses</option>
            {ACCESS_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                Akses: {st}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#171E24] outline-none"
          >
            <option value="all">Semua Status Pipeline</option>
            {SALES_PIPELINE_STAGES.map((st) => (
              <option key={st} value={st}>
                Pipeline: {st}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Tanggal:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-[#171E24] min-h-[38px]"
            />
            <span>s/d</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-[#171E24] min-h-[38px]"
            />
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto text-xs font-semibold text-slate-500 hover:text-[#2F70F2] cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      </div>

      {/* Inline Add Follow-up Note Composer */}
      {noteTarget && (
        <form
          onSubmit={handleSaveNote}
          className="bg-[#F0F7FF] border border-blue-200 rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-[#2F70F2]">
              Tambah Catatan Follow-Up — {noteTarget.name} ({noteTarget.requestId})
            </div>
            <button
              type="button"
              onClick={() => setNoteTarget(null)}
              className="text-slate-400 hover:text-slate-700"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={noteType}
              onChange={(e) =>
                setNoteType(e.target.value as 'WhatsApp' | 'Email' | 'Telepon' | 'Catatan')
              }
              className="rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-[#171E24]"
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
              <option value="Telepon">Telepon</option>
              <option value="Catatan">Catatan Internal</option>
            </select>
            <input
              type="text"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Catat hasil komunikasi, respons calon klien, kebutuhan fitur, atau jadwal follow-up berikutnya..."
              className="flex-1 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-sm text-[#171E24] focus:border-[#2F70F2] outline-none"
            />
            <button
              type="submit"
              disabled={savingNote}
              className="px-4 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              {savingNote ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      )}

      {/* Admin Access Extension Panel (Mandatory Reason) */}
      {extendTarget && (
        <form
          onSubmit={handleSubmitExtension}
          className="bg-blue-50/90 border-2 border-[#2F70F2]/40 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#2F70F2]">
                Perpanjang Masa Akses Demo
              </div>
              <div className="text-sm font-bold text-[#171E24] mt-0.5">
                {extendTarget.fullName} ({extendTarget.businessName}) — {extendTarget.demoName}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Request ID: {extendTarget.id} · Kedaluwarsa saat ini: {formatWib(extendTarget.expiresAt)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExtendTarget(null)}
              className="text-slate-400 hover:text-slate-700"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tambahan Durasi Akses
              </label>
              <select
                value={extendHours}
                onChange={(e) => setExtendHours(Number(e.target.value))}
                className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm text-[#171E24]"
              >
                <option value={24}>+24 Jam (1 Hari)</option>
                <option value={72}>+72 Jam (3 Hari)</option>
                <option value={168}>+168 Jam (7 Hari)</option>
                <option value={336}>+336 Jam (14 Hari)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Alasan Perpanjangan (Wajib dicatat di audit log) *
              </label>
              <input
                type="text"
                required
                value={extendReason}
                onChange={(e) => setExtendReason(e.target.value)}
                placeholder="Contoh: Klien meminta waktu tambahan untuk review bersama direksi."
                className="w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setExtendTarget(null)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={extending}
              className="px-5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {extending ? 'Memproses...' : `Konfirmasi Perpanjang (+${extendHours} Jam)`}
            </button>
          </div>
        </form>
      )}

      {/* Admin Access Revocation Panel */}
      {revokeTarget && (
        <form
          onSubmit={handleSubmitRevoke}
          className="bg-red-50/90 border-2 border-red-300 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold text-red-800">
              Cabut Akses Demo: {revokeTarget.fullName} ({revokeTarget.id})
            </div>
            <button
              type="button"
              onClick={() => setRevokeTarget(null)}
              className="text-red-500 hover:text-red-800"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Alasan pencabutan akses (opsional)..."
              className="flex-1 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm text-[#171E24]"
            />
            <button
              type="submit"
              disabled={revoking}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              {revoking ? 'Mencabut...' : 'Cabut Akses Sekarang'}
            </button>
          </div>
        </form>
      )}

      {/* Demo Leads Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-[#171E24]">
            Daftar Pengajuan Demo &amp; Follow-Up ({registrations.length})
          </div>
          <span className="text-xs text-slate-500">
            Status Akses &amp; Sales Pipeline dikelola terpisah (Expired ≠ Lost)
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat data Demo Leads...</div>
        ) : registrations.length === 0 ? (
          <div className="p-12 text-center">
            <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">
              person_search
            </span>
            <div className="text-sm font-bold text-[#171E24]">Belum ada data Demo Leads</div>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Setiap pengajuan akses demo 7 hari akan tercatat otomatis di sini lengkap dengan countdown masa berlaku dan riwayat follow-up Sales.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {registrations.map((row) => {
              const isExpanded = expandedRowId === row.id;
              const isExpiredOrRevoked =
                row.accessStatus === 'Expired' || row.accessStatus === 'Revoked';
              const waExpiringHref = buildWhatsAppHref(
                row.whatsapp,
                buildExpiringSoonWhatsAppMessage(row.fullName)
              );
              const waExpiredHref = buildWhatsAppHref(
                row.whatsapp,
                buildExpiredWhatsAppMessage(row.fullName)
              );
              const emailHref = `mailto:${encodeURIComponent(
                row.email
              )}?subject=${encodeURIComponent(
                `Tindak Lanjut Demo ${row.demoName} — Smart Tech Digital Indonesia`
              )}&body=${encodeURIComponent(
                isExpiredOrRevoked
                  ? buildExpiredWhatsAppMessage(row.fullName)
                  : buildExpiringSoonWhatsAppMessage(row.fullName)
              )}`;

              return (
                <div key={row.id} className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors">
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                    {/* Col 1: Contact & Business */}
                    <div className="xl:col-span-3 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-sm text-[#171E24]">{row.fullName}</span>
                        {row.isRepeatContact && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                            {row.totalDemosAccessed} demos
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        {row.businessName} · <span className="font-normal text-slate-500">{row.businessCategory}</span>
                      </div>
                      <div className="text-xs text-slate-600">{row.email}</div>
                      <div className="text-xs font-mono text-slate-700">{row.whatsapp}</div>
                      {isSafeExternalUrl(row.businessWebsite) && (
                        <a
                          href={row.businessWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#2F70F2] hover:underline"
                        >
                          <span className="truncate max-w-[180px]">{row.businessWebsite}</span>
                          <span className="material-symbols-outlined text-[12px]">open_in_new</span>
                        </a>
                      )}
                      <div className="text-[11px] text-slate-400 font-mono">
                        {row.id} · {row.leadId}
                      </div>
                    </div>

                    {/* Col 2: Demo & Access Validity (168h WIB) */}
                    <div className="xl:col-span-3 space-y-1.5 text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#F0F7FF] text-[#2F70F2] font-bold text-[10px]">
                          {row.demoId}
                        </span>
                        <span className="font-bold text-[#171E24]">{row.demoName}</span>
                      </div>
                      <div className="text-slate-600">Layanan: <strong>{row.selectedService}</strong></div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            APPROVAL_BADGE_MAP[row.approvalStatus] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {row.approvalStatus}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            ACCESS_BADGE_MAP[row.accessStatus] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {row.accessStatus}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {row.approvalStatus === 'Rejected'
                            ? 'Pengajuan Ditolak'
                            : formatRemainingShort(row.remainingMs, row.accessStatus)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 space-y-0.5">
                        <div>Pengajuan: {formatWib(row.registeredAt)}</div>
                        <div>Diberikan: {row.grantedAt ? formatWib(row.grantedAt) : 'Belum disetujui'}</div>
                        <div>
                          Kedaluwarsa:{' '}
                          <strong className="text-[#171E24]">
                            {row.expiresAt ? formatWib(row.expiresAt) : '-'}
                          </strong>
                        </div>
                        <div>
                          Kunjungan: <strong>{row.totalAccessCount || 0}×</strong>
                          {row.lastAccessedAt ? ` · Terakhir ${formatWib(row.lastAccessedAt)}` : ' · Belum dibuka'}
                        </div>
                      </div>
                    </div>

                    {/* Col 3: Sales PIC & 11-Stage Sales Pipeline */}
                    <div className="xl:col-span-3 space-y-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Sales Pipeline (Terpisah dari Status Akses)
                        </label>
                        <select
                          value={row.pipelineStatus}
                          onChange={(e) =>
                            handlePipelineChange(
                              row.id,
                              e.target.value as DemoSalesPipelineStatus
                            )
                          }
                          aria-label={`Pipeline ${row.fullName}`}
                          className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${
                            PIPELINE_BADGE_MAP[row.pipelineStatus] ||
                            'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {SALES_PIPELINE_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Sales PIC
                        </label>
                        <select
                          value={row.salesPic || 'Tim Sales Smart Tech'}
                          onChange={(e) => handleAssignSales(row.id, e.target.value)}
                          aria-label={`Sales PIC ${row.fullName}`}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#171E24] outline-none"
                        >
                          {salesPicOptions.map((pic) => (
                            <option key={pic} value={pic}>
                              {pic}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Col 4: Sales Follow-Up & Lifecycle Controls */}
                    <div className="xl:col-span-3 flex flex-wrap xl:justify-end gap-2 text-xs">
                      <a
                        href={isExpiredOrRevoked ? waExpiredHref : waExpiringHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        title={
                          isExpiredOrRevoked
                            ? 'Template WhatsApp Demo Sudah Berakhir'
                            : 'Template WhatsApp Demo Hampir Berakhir'
                        }
                      >
                        <span className="material-symbols-outlined text-sm">chat</span>
                        WA {isExpiredOrRevoked ? 'Expired' : 'Follow Up'}
                      </a>

                      <a
                        href={emailHref}
                        className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#171E24] font-semibold"
                      >
                        <span className="material-symbols-outlined text-sm text-[#2F70F2]">mail</span>
                        Email
                      </a>

                      <button
                        type="button"
                        onClick={() => handleMarkContacted(row)}
                        className="min-h-[38px] px-3 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-semibold cursor-pointer"
                      >
                        Mark Contacted
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNoteTarget({
                            requestId: row.id,
                            leadId: row.leadId,
                            name: row.fullName,
                          });
                          setNoteContent('');
                        }}
                        className="min-h-[38px] px-3 py-2 rounded-lg bg-[#F0F7FF] hover:bg-blue-100 text-[#2F70F2] font-semibold cursor-pointer"
                      >
                        + Note ({row.notesCount})
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCreateProposal(row)}
                        className="min-h-[38px] px-3 py-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-semibold cursor-pointer"
                      >
                        Create Proposal
                      </button>

                      {row.approvalStatus === 'Approved' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setExtendTarget(row);
                              setExtendHours(168);
                              setExtendReason('');
                            }}
                            className="min-h-[38px] px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
                          >
                            Perpanjang Akses
                          </button>

                          {row.accessStatus !== 'Revoked' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRevokeTarget(row);
                                setRevokeReason('');
                              }}
                              className="min-h-[38px] px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold cursor-pointer"
                            >
                              Cabut Akses
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/demo-approvals')}
                          className="min-h-[38px] px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold cursor-pointer"
                        >
                          Tinjau Approval
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                        className="min-h-[38px] px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#171E24] font-semibold cursor-pointer"
                      >
                        {isExpanded ? 'Tutup Riwayat' : 'Riwayat & Template'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigate(`/admin/leads/${row.leadId}`)}
                        className="min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
                      >
                        CRM Detail
                      </button>
                    </div>
                  </div>

                  {/* Expanded Activity History, Extension Audit Log & Dual WhatsApp Templates */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                      {/* Dual WhatsApp Templates */}
                      <div className="bg-[#F0F7FF] rounded-xl border border-blue-100 p-3.5 space-y-2.5">
                        <div className="font-bold text-[#171E24] flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-base text-emerald-600">
                            forum
                          </span>
                          Template WhatsApp Follow-Up
                        </div>
                        <div className="space-y-2">
                          <div className="bg-white rounded-lg p-2.5 border border-blue-100">
                            <div className="font-semibold text-amber-800 mb-1">
                              1. Ketika Demo Hampir Berakhir (&le; 24 Jam)
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed mb-2">
                              {buildExpiringSoonWhatsAppMessage(row.fullName)}
                            </p>
                            <a
                              href={waExpiringHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                            >
                              Kirim via WhatsApp →
                            </a>
                          </div>
                          <div className="bg-white rounded-lg p-2.5 border border-blue-100">
                            <div className="font-semibold text-red-700 mb-1">
                              2. Ketika Demo Sudah Berakhir (&gt; 168 Jam)
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed mb-2">
                              {buildExpiredWhatsAppMessage(row.fullName)}
                            </p>
                            <a
                              href={waExpiredHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                            >
                              Kirim via WhatsApp →
                            </a>
                          </div>
                        </div>
                      </div>

                      {/* Extension History Audit */}
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2">
                        <div className="font-bold text-[#171E24]">
                          Riwayat Perpanjangan Akses ({row.extensions?.length || 0})
                        </div>
                        {!row.extensions || row.extensions.length === 0 ? (
                          <div className="text-slate-500">
                            Belum pernah diperpanjang (menggunakan masa berlaku default 168 jam).
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-52 overflow-y-auto">
                            {row.extensions.map((ext) => (
                              <div
                                key={ext.id}
                                className="bg-white rounded-lg p-2.5 border border-slate-200 space-y-0.5"
                              >
                                <div className="font-bold text-[#2F70F2]">
                                  +{ext.addedHours} Jam · oleh {ext.extendedBy}
                                </div>
                                <div className="text-slate-500">
                                  Waktu: {formatWib(ext.extendedAt)}
                                </div>
                                <div className="text-slate-700">
                                  Sampai: <strong>{formatWib(ext.newExpiresAt)}</strong>
                                </div>
                                <div className="text-slate-600 italic">
                                  Alasan: &ldquo;{ext.reason}&rdquo;
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Communication Notes & Client Activity Timeline */}
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2">
                        <div className="font-bold text-[#171E24]">
                          Riwayat Aktivitas &amp; Catatan Komunikasi
                        </div>
                        <div className="space-y-1.5 max-h-52 overflow-y-auto">
                          {(row.leadNotes || []).map((n) => (
                            <div
                              key={n.id}
                              className="bg-white rounded-lg p-2 border border-blue-100"
                            >
                              <div className="flex items-center justify-between text-[10px] text-slate-400">
                                <span className="font-bold text-[#2F70F2]">
                                  [{n.type}] {n.author}
                                </span>
                                <span>{formatWib(n.date)}</span>
                              </div>
                              <div className="text-slate-700 mt-0.5">{n.content}</div>
                            </div>
                          ))}
                          {(row.leadActivities || []).slice(0, 6).map((act, i) => (
                            <div
                              key={`${row.id}-act-${i}`}
                              className="bg-white rounded-lg p-2 border border-slate-200"
                            >
                              <div className="flex items-center justify-between text-[10px] text-slate-400">
                                <span className="font-semibold text-[#171E24]">{act.action}</span>
                                <span>{formatWib(act.date)}</span>
                              </div>
                              {act.note && <div className="text-slate-600 mt-0.5">{act.note}</div>}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
