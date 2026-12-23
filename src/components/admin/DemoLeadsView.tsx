import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '../../lib/adminAuthClient';
import { buildValidatedWhatsAppUrl } from '../../lib/demoRequestWhatsApp';
import { useLanguage } from '../../i18n';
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

export function buildExpiringSoonWhatsAppMessage(
  fullName: string,
  lang: 'id' | 'en' = 'id',
  demoName?: string
): string {
  const cleanDemo = (demoName || '').trim();
  if (lang === 'en') {
    const productPhrase = cleanDemo ? `the *${cleanDemo}* demo` : 'the website demo';
    return `Hello ${fullName}, thank you for trying ${productPhrase} from Smart Tech Digital Indonesia. We would love to know whether the demo meets your business requirements. If there are any features or customizations you would like to discuss, our team is ready to assist.`;
  }
  const productPhrase = cleanDemo ? `demo produk *${cleanDemo}*` : 'demo website';
  return `Halo ${fullName}, terima kasih telah mencoba ${productPhrase} dari Smart Tech Digital Indonesia. Kami ingin mengetahui apakah demo yang Anda lihat sudah sesuai dengan kebutuhan bisnis Anda. Jika ada fitur atau penyesuaian yang ingin dibahas, tim kami siap membantu.`;
}

export function buildExpiredWhatsAppMessage(
  fullName: string,
  lang: 'id' | 'en' = 'id',
  demoName?: string
): string {
  const cleanDemo = (demoName || '').trim();
  if (lang === 'en') {
    const productPhrase = cleanDemo ? `the *${cleanDemo}* demo` : 'the Smart Tech demo';
    return `Hello ${fullName}, your access window for ${productPhrase} has expired. We are following up to see if you are interested in moving forward with developing this solution for your business. If so, we would be happy to prepare a quotation and consultation.`;
  }
  const productPhrase = cleanDemo ? `demo produk *${cleanDemo}*` : 'demo Smart Tech';
  return `Halo ${fullName}, masa akses ${productPhrase} yang sebelumnya kami berikan telah berakhir. Kami ingin menindaklanjuti apakah Anda tertarik melanjutkan pengembangan solusi tersebut untuk bisnis Anda. Jika berkenan, kami dapat membantu memberikan penawaran dan konsultasi lebih lanjut.`;
}

function buildWhatsAppHref(
  rawPhone: string,
  message: string,
  fullName?: string,
  demoCategoryLabel?: string
): string {
  const result = buildValidatedWhatsAppUrl({
    whatsapp: rawPhone,
    fullName: fullName || '',
    demoCategoryLabel: demoCategoryLabel || '',
    message,
    requireCategory: true,
  });
  return result.valid ? result.waUrl : '';
}

function formatWib(isoUtc?: string, lang: 'id' | 'en' = 'id'): string {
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
  lang: 'id' | 'en' = 'id'
): string {
  if (accessStatus === 'Not Granted') {
    return lang === 'en' ? 'Awaiting Approval' : 'Menunggu Persetujuan';
  }
  if (accessStatus === 'Awaiting Redemption') {
    return lang === 'en' ? 'Awaiting Code Activation' : 'Menunggu Aktivasi Kode';
  }
  if (accessStatus === 'Revoked') {
    return lang === 'en' ? 'Revoked by Admin' : 'Dicabut Admin';
  }
  if (accessStatus === 'Expired' || ms <= 0) {
    return lang === 'en' ? 'Expired' : 'Kedaluwarsa';
  }
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (lang === 'en') {
    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${mins}m left`;
    return `${Math.max(1, mins)}m left`;
  }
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
  const { lang, bi, translateStatus } = useLanguage();
  const [data, setData] = useState<DemoLeadsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const translateServiceOption = (s: string) => {
    switch (s) {
      case 'Website Development':
        return bi('Pembuatan Website', 'Website Development');
      case 'Mobile Application Development':
        return bi('Pembuatan Aplikasi Mobile', 'Mobile Application Development');
      case 'E-Commerce Website':
        return bi('Website E-Commerce', 'E-Commerce Website');
      case 'Custom Web Application':
        return bi('Aplikasi Web Kustom', 'Custom Web Application');
      case 'Digital Marketing':
        return bi('Pemasaran Digital', 'Digital Marketing');
      case 'Other':
        return bi('Lainnya', 'Other');
      default:
        return s;
    }
  };

  const translatePipelineStage = (st: DemoSalesPipelineStatus | string) => {
    switch (st) {
      case 'New Demo Request':
        return bi('Permintaan Demo Baru', 'New Demo Request');
      case 'Demo Access Granted':
        return bi('Akses Demo Diberikan', 'Demo Access Granted');
      case 'Demo Viewed':
        return bi('Demo Sudah Dilihat', 'Demo Viewed');
      case 'Follow-up Required':
        return bi('Perlu Tindak Lanjut', 'Follow-up Required');
      case 'Contacted':
        return bi('Sudah Dihubungi', 'Contacted');
      case 'Interested':
        return bi('Berminat', 'Interested');
      case 'Qualified':
        return bi('Terverifikasi', 'Qualified');
      case 'Proposal Sent':
        return bi('Proposal Terkirim', 'Proposal Sent');
      case 'Negotiation':
        return bi('Negosiasi', 'Negotiation');
      case 'Converted / Won':
        return bi('Menjadi Klien / Menang', 'Converted / Won');
      case 'Lost / Not Interested':
        return bi('Tidak Lanjut / Batal', 'Lost / Not Interested');
      default:
        return translateStatus(st);
    }
  };

  const translateAccessStatus = (st: DemoAccessStatus | string) => {
    switch (st) {
      case 'Not Granted':
        return bi('Belum Diberikan', 'Not Granted');
      case 'Awaiting Redemption':
        return bi('Menunggu Aktivasi', 'Awaiting Redemption');
      case 'Active':
        return bi('Aktif', 'Active');
      case 'Expiring Soon':
        return bi('Hampir Berakhir', 'Expiring Soon');
      case 'Expired':
        return bi('Kedaluwarsa', 'Expired');
      case 'Revoked':
        return bi('Dicabut', 'Revoked');
      case 'Extended':
        return bi('Diperpanjang', 'Extended');
      default:
        return translateStatus(st);
    }
  };

  const translateApprovalStatus = (st: DemoApprovalStatus | string) => {
    switch (st) {
      case 'Pending Approval':
        return bi('Menunggu Persetujuan', 'Pending Approval');
      case 'Under Review':
        return bi('Sedang Ditinjau', 'Under Review');
      case 'Approved':
        return bi('Disetujui', 'Approved');
      case 'Rejected':
        return bi('Ditolak', 'Rejected');
      default:
        return translateStatus(st);
    }
  };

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
        showToast(
          json.error || bi('Gagal memuat data Prospek Demo.', 'Failed to load Demo Leads data.'),
          'error'
        );
      }
    } catch {
      showToast(
        bi(
          'Terjadi kesalahan jaringan saat memuat Prospek Demo.',
          'A network error occurred while loading Demo Leads.'
        ),
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [buildQueryString, showToast, bi]);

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
        showToast(
          bi(
            `Pipeline penjualan diperbarui ke "${translatePipelineStage(nextStatus)}".`,
            `Sales pipeline updated to "${translatePipelineStage(nextStatus)}".`
          ),
          'success'
        );
        fetchDemoLeads();
      } else {
        showToast(
          json.error || bi('Gagal memperbarui pipeline.', 'Failed to update pipeline.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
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
        showToast(
          json.message || bi('PIC Penjualan berhasil diperbarui.', 'Sales PIC updated successfully.'),
          'success'
        );
        fetchDemoLeads();
      } else {
        showToast(
          json.error || bi('Gagal menetapkan PIC Penjualan.', 'Failed to assign Sales PIC.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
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
            note: bi(
              `Tim penjualan telah menghubungi ${row.fullName} terkait demo "${row.demoName}".`,
              `Sales contacted ${row.fullName} regarding demo "${row.demoName}".`
            ),
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          bi(
            `${row.fullName} ditandai sebagai Sudah Dihubungi.`,
            `${row.fullName} marked as Contacted.`
          ),
          'success'
        );
        fetchDemoLeads();
      } else {
        showToast(
          json.error || bi('Gagal memperbarui status tindak lanjut.', 'Failed to update follow-up status.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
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
        showToast(
          bi(
            `Proposal ${json.data.proposal.id} berhasil dibuat!`,
            `Proposal ${json.data.proposal.id} created successfully!`
          ),
          'success'
        );
        onNavigate(`/admin/proposals/${json.data.proposal.id}`);
      } else {
        showToast(
          json.error || bi('Gagal membuat proposal.', 'Failed to create proposal.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTarget || noteContent.trim().length < 2) {
      showToast(
        bi('Catatan tindak lanjut minimal 2 karakter.', 'Follow-up note must be at least 2 characters.'),
        'error'
      );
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
        showToast(
          bi('Catatan tindak lanjut berhasil disimpan ke CRM.', 'Follow-up note saved to CRM.'),
          'success'
        );
        setNoteTarget(null);
        setNoteContent('');
        fetchDemoLeads();
      } else {
        showToast(
          json.error || bi('Gagal menyimpan catatan.', 'Failed to save note.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleSubmitExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendTarget) return;
    if (extendReason.trim().length < 5) {
      showToast(
        bi(
          'Alasan perpanjangan wajib diisi (minimal 5 karakter).',
          'Extension reason is required (minimum 5 characters).'
        ),
        'error'
      );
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
        showToast(
          json.message || bi('Masa akses demo berhasil diperpanjang.', 'Demo access extended successfully.'),
          'success'
        );
        setExtendTarget(null);
        setExtendReason('');
        setExtendHours(168);
        fetchDemoLeads();
      } else {
        showToast(
          json.error || bi('Gagal memperpanjang masa akses.', 'Failed to extend access window.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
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
            `Akses demo ${revokeTarget.id} telah dicabut.`,
            `Demo access ${revokeTarget.id} has been revoked.`
          ),
          'success'
        );
        setRevokeTarget(null);
        setRevokeReason('');
        fetchDemoLeads();
      } else {
        showToast(
          json.error || bi('Gagal mencabut akses demo.', 'Failed to revoke demo access.'),
          'error'
        );
      }
    } catch {
      showToast(bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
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
        showToast(
          bi('Gagal mengekspor CSV Prospek Demo.', 'Failed to export Demo Leads CSV.'),
          'error'
        );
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
      showToast(
        bi('Ekspor CSV Prospek Demo berhasil diunduh.', 'Demo Leads CSV downloaded successfully.'),
        'success'
      );
    } catch {
      showToast(
        bi('Terjadi kesalahan saat mengekspor CSV.', 'An error occurred while exporting CSV.'),
        'error'
      );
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
            {bi(
              'Kontrol Akses 7 Hari & Pipeline Akuisisi Penjualan',
              '7-Day Access Control & Sales Acquisition Pipeline'
            )}
          </div>
          <h1 className="type-h2 font-extrabold text-[#171E24]">
            {bi('Prospek Demo & Tindak Lanjut Penjualan', 'Demo Leads & Sales Follow-Up')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {bi(
              'Pantau masa berlaku akses demo 168 jam (WIB), status tindak lanjut tim penjualan, perpanjangan akses, dan konversi klien.',
              'Monitor 168-hour demo access windows (WIB), sales follow-up status, access extensions, and client conversions.'
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onNavigate('/admin/demo-approvals')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-sm font-semibold text-amber-900 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base text-amber-700">verified_user</span>
            <span>{bi('Persetujuan Demo', 'Demo Approvals')}</span>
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
            {bi('Kelola & Bagikan Demo', 'Manage & Share Demos')}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">download</span>
            {exporting ? bi('Mengekspor...', 'Exporting...') : bi('Ekspor CSV', 'Export CSV')}
          </button>
        </div>
      </div>

      {/* 11-KPI Summary Dashboard (Access Lifecycle + Sales Pipeline) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">
            {bi('Total Permintaan Demo', 'Total Demo Requests')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-[#171E24]">
            {analytics?.totalDemoRequests ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {analytics?.totalUniqueLeads ?? 0} {bi('prospek unik', 'unique leads')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase">
            {bi('Akses Demo Aktif', 'Active Demo Access')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-emerald-600">
            {analytics?.activeDemoAccess ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {bi('Dalam masa 168 jam', 'Within 168-hour window')}
          </div>
        </div>

        <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-4">
          <div className="text-[11px] font-semibold text-amber-800 uppercase">
            {bi('Berakhir ≤ 24 Jam', 'Expiring ≤ 24 Hours')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-amber-700">
            {analytics?.expiringWithin24Hours ?? 0}
          </div>
          <div className="text-[11px] text-amber-700/80 mt-0.5">
            {bi('Segera tindak lanjuti', 'Follow up soon')}
          </div>
        </div>

        <div className="bg-red-50/50 rounded-2xl border border-red-200 p-4">
          <div className="text-[11px] font-semibold text-red-700 uppercase">
            {bi('Akses Demo Kedaluwarsa', 'Expired Demo Access')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-red-600">
            {analytics?.expiredDemoAccess ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {bi('Melewati 168 jam', 'Past 168 hours')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">
            {bi('Total Demo Dilihat', 'Total Demo Viewed')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-[#2F70F2]">
            {analytics?.totalDemoViewed ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {bi('Sudah dibuka klien', 'Opened by prospects')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 p-4">
          <div className="text-[11px] font-semibold text-amber-700 uppercase">
            {bi('Perlu Tindak Lanjut', 'Follow-up Required')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-amber-600">
            {analytics?.followUpRequired ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {bi('Menunggu tindakan penjualan', 'Awaiting sales action')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">
            {bi('Prospek Dihubungi', 'Leads Contacted')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-sky-600">
            {analytics?.leadsContacted ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {bi('Sudah dihubungi', 'Already contacted')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">
            {bi('Prospek Berminat', 'Interested Leads')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-indigo-600">
            {analytics?.interestedLeads ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {bi('Berminat & Terverifikasi', 'Interested & Qualified')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">
            {bi('Proposal Terkirim', 'Proposals Sent')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-purple-600">
            {analytics?.proposalsSent ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {bi('Penawaran dikirim', 'Quotations delivered')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase">
            {bi('Klien Terkonversi', 'Converted Clients')}
          </div>
          <div className="mt-1.5 type-metric-sm font-extrabold text-emerald-600">
            {analytics?.convertedClients ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {bi('Menang / Klien Baru', 'Won / New Clients')}
          </div>
        </div>

        <div className="bg-[#171E24] text-white rounded-2xl p-4 sm:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-[#00D2D3] uppercase">
                {bi('Rasio Konversi Penjualan', 'Sales Conversion Rate')}
              </div>
              <div className="mt-1 type-metric-sm font-extrabold text-white">
                {analytics?.conversionRate ?? 0}%
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {bi('Demo Terpopuler:', 'Top Demo:')}{' '}
                {analytics?.topDemo?.demoName || bi('Belum ada data', 'No data yet')}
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
            {bi(
              'Performa per Demo Website (Daya Tarik & Konversi)',
              'Performance by Website Demo (Engagement & Conversion)'
            )}
          </h2>
          <span className="text-xs text-slate-500">
            {bi('Zona waktu tampilan: Asia/Jakarta (WIB)', 'Display timezone: Asia/Jakarta (WIB)')}
          </span>
        </div>

        {topDemos.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            {bi(
              'Belum ada pengajuan akses demo. Bagikan tautan demo dari menu Manajemen Demo untuk mulai mengakuisisi prospek.',
              'No demo access requests yet. Share a demo link from Demo Management to start capturing leads.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 uppercase tracking-wider">
                  <th className="py-2 pr-3 font-semibold">{bi('Demo Website', 'Website Demo')}</th>
                  <th className="py-2 px-3 font-semibold text-right">{bi('Pengunjung', 'Visitors')}</th>
                  <th className="py-2 px-3 font-semibold text-right">{bi('Pengajuan', 'Requests')}</th>
                  <th className="py-2 px-3 font-semibold text-right">{bi('Dilihat', 'Viewed')}</th>
                  <th className="py-2 px-3 font-semibold text-right">{bi('Aktif', 'Active')}</th>
                  <th className="py-2 px-3 font-semibold text-right">{bi('Kedaluwarsa', 'Expired')}</th>
                  <th className="py-2 px-3 font-semibold text-right">{bi('Konversi', 'Converted')}</th>
                  <th className="py-2 pl-3 font-semibold text-right">{bi('Rasio Konv.', 'Conv. Rate')}</th>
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
            placeholder={bi(
              'Cari ID Permintaan, Nama, Email, WhatsApp, Bisnis...',
              'Search Request ID, Name, Email, WhatsApp, Business...'
            )}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#171E24] focus:border-[#2F70F2] outline-none"
          />

          <select
            value={demoId}
            onChange={(e) => setDemoId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#171E24] outline-none"
          >
            <option value="all">{bi('Semua Demo Website', 'All Website Demos')}</option>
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
            <option value="all">{bi('Semua Layanan', 'All Services')}</option>
            {[
              'Website Development',
              'Mobile Application Development',
              'E-Commerce Website',
              'Custom Web Application',
              'Digital Marketing',
              'Other',
            ].map((s) => (
              <option key={s} value={s}>
                {translateServiceOption(s)}
              </option>
            ))}
          </select>

          <select
            value={salesPicFilter}
            onChange={(e) => setSalesPicFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#171E24] outline-none"
          >
            <option value="all">{bi('Semua PIC Penjualan', 'All Sales PICs')}</option>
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
            <option value="all">{bi('Semua Status Akses', 'All Access Statuses')}</option>
            {ACCESS_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {bi('Akses:', 'Access:')} {translateAccessStatus(st)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#171E24] outline-none"
          >
            <option value="all">{bi('Semua Status Pipeline', 'All Pipeline Statuses')}</option>
            {SALES_PIPELINE_STAGES.map((st) => (
              <option key={st} value={st}>
                {bi('Pipeline:', 'Pipeline:')} {translatePipelineStage(st)}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{bi('Tanggal:', 'Date:')}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-[#171E24] min-h-[38px]"
            />
            <span>{bi('s/d', 'to')}</span>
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
            {bi('Atur Ulang Filter', 'Reset Filters')}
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
              {bi('Tambah Catatan Tindak Lanjut', 'Add Follow-Up Note')} — {noteTarget.name} ({noteTarget.requestId})
            </div>
            <button
              type="button"
              onClick={() => setNoteTarget(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label={bi('Tutup', 'Close')}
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
              <option value="Telepon">{bi('Telepon', 'Phone Call')}</option>
              <option value="Catatan">{bi('Catatan Internal', 'Internal Note')}</option>
            </select>
            <input
              type="text"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={bi(
                'Catat hasil komunikasi, respons calon klien, kebutuhan fitur, atau jadwal tindak lanjut berikutnya...',
                'Log call outcomes, prospect feedback, requested features, or next follow-up schedule...'
              )}
              className="flex-1 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-sm text-[#171E24] focus:border-[#2F70F2] outline-none"
            />
            <button
              type="submit"
              disabled={savingNote}
              className="px-4 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              {savingNote ? bi('Menyimpan...', 'Saving...') : bi('Simpan Catatan', 'Save Note')}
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
                {bi('Perpanjang Masa Akses Demo', 'Extend Demo Access Window')}
              </div>
              <div className="text-sm font-bold text-[#171E24] mt-0.5">
                {extendTarget.fullName} ({extendTarget.businessName}) — {extendTarget.demoName}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                {bi('ID Permintaan:', 'Request ID:')} {extendTarget.id} ·{' '}
                {bi('Kedaluwarsa saat ini:', 'Current expiry:')} {formatWib(extendTarget.expiresAt, lang)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExtendTarget(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label={bi('Tutup', 'Close')}
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('Tambahan Durasi Akses', 'Additional Access Duration')}
              </label>
              <select
                value={extendHours}
                onChange={(e) => setExtendHours(Number(e.target.value))}
                className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm text-[#171E24]"
              >
                <option value={24}>{bi('+24 Jam (1 Hari)', '+24 Hours (1 Day)')}</option>
                <option value={72}>{bi('+72 Jam (3 Hari)', '+72 Hours (3 Days)')}</option>
                <option value={168}>{bi('+168 Jam (7 Hari)', '+168 Hours (7 Days)')}</option>
                <option value={336}>{bi('+336 Jam (14 Hari)', '+336 Hours (14 Days)')}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi(
                  'Alasan Perpanjangan (Wajib dicatat di log audit) *',
                  'Reason for Extension (Recorded in Audit Log) *'
                )}
              </label>
              <input
                type="text"
                required
                value={extendReason}
                onChange={(e) => setExtendReason(e.target.value)}
                placeholder={bi(
                  'Contoh: Klien meminta waktu tambahan untuk peninjauan bersama direksi.',
                  'e.g. Client requested extra time to review with executive stakeholders.'
                )}
                className="w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setExtendTarget(null)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              {bi('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={extending}
              className="px-5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {extending
                ? bi('Memproses...', 'Processing...')
                : bi(
                    `Konfirmasi Perpanjang (+${extendHours} Jam)`,
                    `Confirm Extension (+${extendHours} Hours)`
                  )}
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
              {bi('Cabut Akses Demo:', 'Revoke Demo Access:')} {revokeTarget.fullName} ({revokeTarget.id})
            </div>
            <button
              type="button"
              onClick={() => setRevokeTarget(null)}
              className="text-red-500 hover:text-red-800 cursor-pointer"
              aria-label={bi('Tutup', 'Close')}
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder={bi(
                'Alasan pencabutan akses (opsional)...',
                'Reason for revoking access (optional)...'
              )}
              className="flex-1 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm text-[#171E24]"
            />
            <button
              type="submit"
              disabled={revoking}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              {revoking
                ? bi('Mencabut...', 'Revoking...')
                : bi('Cabut Akses Sekarang', 'Revoke Access Now')}
            </button>
          </div>
        </form>
      )}

      {/* Demo Leads Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-[#171E24]">
            {bi(
              `Daftar Pengajuan Demo & Tindak Lanjut (${registrations.length})`,
              `Demo Requests & Follow-Up List (${registrations.length})`
            )}
          </div>
          <span className="text-xs text-slate-500">
            {bi(
              'Status Akses & Pipeline Penjualan dikelola terpisah (Kedaluwarsa ≠ Batal)',
              'Access Status & Sales Pipeline are managed independently (Expired ≠ Lost)'
            )}
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi('Memuat data Prospek Demo...', 'Loading Demo Leads data...')}
          </div>
        ) : registrations.length === 0 ? (
          <div className="p-12 text-center">
            <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">
              person_search
            </span>
            <div className="text-sm font-bold text-[#171E24]">
              {bi('Belum ada data Prospek Demo', 'No Demo Leads Available')}
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {bi(
                'Setiap pengajuan akses demo 7 hari akan tercatat otomatis di sini lengkap dengan hitung mundur masa berlaku dan riwayat tindak lanjut tim penjualan.',
                'Every 7-day demo access request is recorded here automatically with expiry countdowns and sales follow-up history.'
              )}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {registrations.map((row) => {
              const isExpanded = expandedRowId === row.id;
              const isExpiredOrRevoked =
                row.accessStatus === 'Expired' || row.accessStatus === 'Revoked';
              const waExpiringMessage = buildExpiringSoonWhatsAppMessage(
                row.fullName,
                lang,
                row.demoName
              );
              const waExpiredMessage = buildExpiredWhatsAppMessage(
                row.fullName,
                lang,
                row.demoName
              );
              const waExpiringHref = buildWhatsAppHref(
                row.whatsapp,
                waExpiringMessage,
                row.fullName,
                row.demoName
              );
              const waExpiredHref = buildWhatsAppHref(
                row.whatsapp,
                waExpiredMessage,
                row.fullName,
                row.demoName
              );
              const emailHref = `mailto:${encodeURIComponent(
                row.email
              )}?subject=${encodeURIComponent(
                bi(
                  `Tindak Lanjut Demo ${row.demoName} — Smart Tech Digital Indonesia`,
                  `Demo Follow-Up: ${row.demoName} — Smart Tech Digital Indonesia`
                )
              )}&body=${encodeURIComponent(
                isExpiredOrRevoked ? waExpiredMessage : waExpiringMessage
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
                            {row.totalDemosAccessed} {bi('demo', 'demos')}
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
                      <div className="text-slate-600">
                        {bi('Layanan:', 'Service:')} <strong>{translateServiceOption(row.selectedService)}</strong>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            APPROVAL_BADGE_MAP[row.approvalStatus] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {translateApprovalStatus(row.approvalStatus)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            ACCESS_BADGE_MAP[row.accessStatus] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {translateAccessStatus(row.accessStatus)}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {row.approvalStatus === 'Rejected'
                            ? bi('Pengajuan Ditolak', 'Request Rejected')
                            : formatRemainingShort(row.remainingMs, row.accessStatus, lang)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 space-y-0.5">
                        <div>
                          {bi('Pengajuan:', 'Submitted:')} {formatWib(row.registeredAt, lang)}
                        </div>
                        <div>
                          {bi('Diberikan:', 'Granted:')}{' '}
                          {row.grantedAt ? formatWib(row.grantedAt, lang) : bi('Belum disetujui', 'Not approved yet')}
                        </div>
                        <div>
                          {bi('Kedaluwarsa:', 'Expires:')}{' '}
                          <strong className="text-[#171E24]">
                            {row.expiresAt ? formatWib(row.expiresAt, lang) : '-'}
                          </strong>
                        </div>
                        <div>
                          {bi('Kunjungan:', 'Visits:')} <strong>{row.totalAccessCount || 0}×</strong>
                          {row.lastAccessedAt
                            ? bi(
                                ` · Terakhir ${formatWib(row.lastAccessedAt, lang)}`,
                                ` · Last ${formatWib(row.lastAccessedAt, lang)}`
                              )
                            : bi(' · Belum dibuka', ' · Not opened yet')}
                        </div>
                      </div>
                    </div>

                    {/* Col 3: Sales PIC & 11-Stage Sales Pipeline */}
                    <div className="xl:col-span-3 space-y-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          {bi(
                            'Pipeline Penjualan (Terpisah dari Status Akses)',
                            'Sales Pipeline (Independent of Access Status)'
                          )}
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
                              {translatePipelineStage(st)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          {bi('PIC Penjualan', 'Sales PIC')}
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
                      {(() => {
                        const primaryWaHref = isExpiredOrRevoked ? waExpiredHref : waExpiringHref;
                        return primaryWaHref ? (
                          <a
                            href={primaryWaHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            title={
                              isExpiredOrRevoked
                                ? bi(
                                    'Template WhatsApp Demo Sudah Berakhir',
                                    'WhatsApp Template for Expired Demo'
                                  )
                                : bi(
                                    'Template WhatsApp Demo Hampir Berakhir',
                                    'WhatsApp Template for Expiring Demo'
                                  )
                            }
                          >
                            <span className="material-symbols-outlined text-sm">chat</span>
                            {isExpiredOrRevoked
                              ? bi('WA Kedaluwarsa', 'WA Expired')
                              : bi('WA Tindak Lanjut', 'WA Follow Up')}
                          </a>
                        ) : (
                          <span
                            title={bi('Nomor WhatsApp atau kategori demo belum valid', 'Invalid WhatsApp number or missing demo category')}
                            className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 py-2 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 font-semibold cursor-not-allowed"
                          >
                            <span className="material-symbols-outlined text-sm">chat_error</span>
                            {bi('WA Belum Valid', 'WA Invalid')}
                          </span>
                        );
                      })()}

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
                        {bi('Tandai Dihubungi', 'Mark Contacted')}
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
                        + {bi('Catatan', 'Note')} ({row.notesCount})
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCreateProposal(row)}
                        className="min-h-[38px] px-3 py-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-semibold cursor-pointer"
                      >
                        {bi('Buat Proposal', 'Create Proposal')}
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
                            {bi('Perpanjang Akses', 'Extend Access')}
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
                              {bi('Cabut Akses', 'Revoke Access')}
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/demo-approvals')}
                          className="min-h-[38px] px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold cursor-pointer"
                        >
                          {bi('Tinjau Persetujuan', 'Review Approval')}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                        className="min-h-[38px] px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#171E24] font-semibold cursor-pointer"
                      >
                        {isExpanded
                          ? bi('Tutup Riwayat', 'Hide History')
                          : bi('Riwayat & Template', 'History & Templates')}
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigate(`/admin/leads/${row.leadId}`)}
                        className="min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
                      >
                        {bi('Detail CRM', 'CRM Detail')}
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
                          {bi('Template Tindak Lanjut WhatsApp', 'WhatsApp Follow-Up Templates')}
                        </div>
                        <div className="space-y-2">
                          <div className="bg-white rounded-lg p-2.5 border border-blue-100">
                            <div className="font-semibold text-amber-800 mb-1">
                              {bi(
                                '1. Ketika Demo Hampir Berakhir (≤ 24 Jam)',
                                '1. When Demo Is Expiring Soon (≤ 24 Hours)'
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed mb-2">
                              {waExpiringMessage}
                            </p>
                            {waExpiringHref ? (
                              <a
                                href={waExpiringHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                              >
                                {bi('Kirim via WhatsApp →', 'Send via WhatsApp →')}
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                                {bi('Nomor WA / kategori demo belum valid', 'Invalid WA number / demo category')}
                              </span>
                            )}
                          </div>
                          <div className="bg-white rounded-lg p-2.5 border border-blue-100">
                            <div className="font-semibold text-red-700 mb-1">
                              {bi(
                                '2. Ketika Demo Sudah Berakhir (> 168 Jam)',
                                '2. When Demo Has Expired (> 168 Hours)'
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed mb-2">
                              {waExpiredMessage}
                            </p>
                            {waExpiredHref ? (
                              <a
                                href={waExpiredHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                              >
                                {bi('Kirim via WhatsApp →', 'Send via WhatsApp →')}
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                                {bi('Nomor WA / kategori demo belum valid', 'Invalid WA number / demo category')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Extension History Audit */}
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2">
                        <div className="font-bold text-[#171E24]">
                          {bi(
                            `Riwayat Perpanjangan Akses (${row.extensions?.length || 0})`,
                            `Access Extension History (${row.extensions?.length || 0})`
                          )}
                        </div>
                        {!row.extensions || row.extensions.length === 0 ? (
                          <div className="text-slate-500">
                            {bi(
                              'Belum pernah diperpanjang (menggunakan masa berlaku standar 168 jam).',
                              'Never extended (using standard 168-hour access window).'
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-52 overflow-y-auto">
                            {row.extensions.map((ext) => (
                              <div
                                key={ext.id}
                                className="bg-white rounded-lg p-2.5 border border-slate-200 space-y-0.5"
                              >
                                <div className="font-bold text-[#2F70F2]">
                                  +{ext.addedHours} {bi('Jam · oleh', 'Hours · by')} {ext.extendedBy}
                                </div>
                                <div className="text-slate-500">
                                  {bi('Waktu:', 'Time:')} {formatWib(ext.extendedAt, lang)}
                                </div>
                                <div className="text-slate-700">
                                  {bi('Berlaku hingga:', 'Valid until:')}{' '}
                                  <strong>{formatWib(ext.newExpiresAt, lang)}</strong>
                                </div>
                                <div className="text-slate-600 italic">
                                  {bi('Alasan:', 'Reason:')} &ldquo;{ext.reason}&rdquo;
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Communication Notes & Client Activity Timeline */}
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2">
                        <div className="font-bold text-[#171E24]">
                          {bi(
                            'Riwayat Aktivitas & Catatan Komunikasi',
                            'Activity History & Communication Notes'
                          )}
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
                                <span>{formatWib(n.date, lang)}</span>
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
                                <span>{formatWib(act.date, lang)}</span>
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
