import React, { Suspense, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { DashboardSummary, Lead } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';
import {
  dedupeAdminRequest,
  getAdminCache,
  setAdminCache,
} from '../../lib/adminDataCache';
import {
  buildDemoConfirmationWhatsAppMessage,
  buildValidatedWhatsAppUrl,
  resolveLeadDemoCategory,
} from '../../lib/demoRequestWhatsApp';
import { useLanguage, type Language } from '../../i18n';

export type OverviewSubTab = 'summary' | 'schedule' | 'reports';

interface DashboardViewProps {
  initialTab?: OverviewSubTab;
  onNavigate: (path: string) => void;
  onToast?: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onLogoUpdated?: (newVersion: number) => void;
  logoVersion?: number;
}

// Lazy-load secondary views so direct routes (/admin/calendar, /admin/reports) keep working
const CalendarView = React.lazy(() =>
  import('./CalendarView').then((m) => ({ default: m.CalendarView }))
);
const ReportsView = React.lazy(() =>
  import('./ReportsView').then((m) => ({ default: m.ReportsView }))
);

function formatRupiah(amount: number): string {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}

function getSimpleLeadStatusLabel(status: string, lang: Language): string {
  const s = (status || '').trim();
  if (['New Lead', 'New Demo Request', 'New', 'Uncontacted', 'Baru', 'Belum Dihubungi'].includes(s)) {
    return lang === 'en' ? 'New' : 'Baru Masuk';
  }
  if (
    [
      'Contacted',
      'Sudah Dihubungi',
      'Follow-up',
      'Follow-up Required',
      'Waiting for Response',
      'Follow-up Lagi',
      'Demo Access Granted',
      'Demo Viewed',
      'Consultation Scheduled',
      'Consultation Completed',
      'Tertarik',
    ].includes(s)
  ) {
    return lang === 'en' ? 'Contacted' : 'Sudah Dihubungi';
  }
  if (['Negotiation', 'Proposal Sent'].includes(s)) {
    return lang === 'en' ? 'Negotiation' : 'Negosiasi';
  }
  if (['Won', 'Converted / Won', 'Converted', 'Menjadi Klien'].includes(s)) {
    return lang === 'en' ? 'Customer' : 'Menjadi Pelanggan';
  }
  if (['Lost', 'Lost / Not Interested', 'Not Qualified', 'Not Interested', 'Tidak Tertarik'].includes(s)) {
    return lang === 'en' ? 'Closed' : 'Tidak Lanjut';
  }
  return s || '-';
}

function buildQuickLeadWaUrl(lead: Lead, lang: Language): string {
  const resolved = resolveLeadDemoCategory(lead);
  if (!resolved.valid || !lead.whatsapp) return '';
  let message = '';
  if (resolved.isDemoRequest) {
    const additionalCategories = resolved.allRequestedDemos
      .map((d) => d.demoName)
      .filter((name) => name.toLowerCase() !== resolved.categoryLabel.toLowerCase());
    try {
      message = buildDemoConfirmationWhatsAppMessage({
        fullName: lead.name,
        demoCategoryLabel: resolved.categoryLabel,
        lang,
        additionalCategories,
        requestId: lead.demoRequestId,
      });
    } catch {
      return '';
    }
  } else if (lang === 'en') {
    message =
      `Hello ${lead.name}, thank you for contacting Smart Tech Digital Indonesia.\n\n` +
      `We have received your inquiry regarding *${resolved.categoryLabel}*.\n\n` +
      `Our team is ready to walk you through our solution or schedule a tailored session for your business needs.\n\n` +
      `Would now be a convenient time for a brief discussion?\n\n` +
      `Best regards,\n*Smart Tech Digital Indonesia*`;
  } else {
    message =
      `Halo ${lead.name}, terima kasih telah menghubungi Smart Tech Digital Indonesia.\n\n` +
      `Kami telah menerima permintaan Anda terkait *${resolved.categoryLabel}*.\n\n` +
      `Tim Smart Tech siap membantu menjelaskan solusi sesuai kebutuhan bisnis Anda.\n\n` +
      `Apakah waktu ini nyaman untuk kami diskusikan lebih lanjut?\n\n` +
      `Salam,\n*Smart Tech Digital Indonesia*`;
  }
  const checked = buildValidatedWhatsAppUrl({
    whatsapp: lead.whatsapp,
    fullName: lead.name,
    demoCategoryLabel: resolved.categoryLabel,
    message,
    requireCategory: resolved.isDemoRequest,
  });
  return checked.valid ? checked.waUrl : '';
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  initialTab = 'summary',
  onNavigate,
  onToast,
}) => {
  const { bi, lang } = useLanguage();
  const DASH_CACHE_KEY = 'dashboard:summary';
  const [activeTab, setActiveTab] = useState<OverviewSubTab>(initialTab);
  const [data, setData] = useState<DashboardSummary | null>(
    () => getAdminCache<DashboardSummary>(DASH_CACHE_KEY)?.value || null
  );
  const [loading, setLoading] = useState<boolean>(
    () => !getAdminCache<DashboardSummary>(DASH_CACHE_KEY)
  );
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadDashboard = React.useCallback(async (opts?: { force?: boolean }) => {
    const cached = getAdminCache<DashboardSummary>(DASH_CACHE_KEY);
    if (cached && !opts?.force) {
      setData(cached.value);
      setLoading(false);
      if (cached.isFresh) return;
    } else if (!cached) {
      setLoading(true);
    }
    setFetchError('');
    try {
      const json = await dedupeAdminRequest(DASH_CACHE_KEY, async () => {
        const dashRes = await adminFetch('/api/admin/dashboard');
        const body = await dashRes.json().catch(() => null);
        return { ok: dashRes.ok, status: dashRes.status, body };
      });
      if (json.ok && json.body?.success && json.body?.data) {
        setAdminCache(DASH_CACHE_KEY, json.body.data as DashboardSummary, 20_000);
        setData(json.body.data);
      } else if (json.status !== 401 && !cached) {
        setFetchError(
          json.body?.error ||
            bi(
              'Gagal memuat ringkasan Beranda. Silakan coba lagi.',
              'Failed to load Home summary. Please try again.'
            )
        );
      }
    } catch {
      if (!cached) {
        setFetchError(
          bi(
            'Koneksi ke server terputus saat memuat Beranda.',
            'Connection to server lost while loading Home.'
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    if (activeTab === 'summary') {
      loadDashboard();
    }
  }, [activeTab, loadDashboard]);

  const kpi = data?.kpi || {
    totalLeads: 0,
    newLeads: 0,
    unfollowedLeads: 0,
    followUpPending: 0,
    pendingProposals: 0,
    activeProjects: 0,
    unpaidInvoices: 0,
    collectedRevenue: 0,
    totalRevenue: 0,
    estimatedRevenue: 0,
    pendingInvoicesAmount: 0,
    pendingDemoApprovals: 0,
    activeDemoCodes: 0,
    expiredDemoCodes: 0,
    totalClients: 0,
    totalCustomers: 0,
    totalConsultations: 0,
    newConsultations: 0,
  };

  const pendingDemos = (data?.pendingDemoRequests || []).slice(0, 5);
  const followUpLeads = (data?.followUpLeads || []).slice(0, 5);
  const activeProjects = (data?.activeProjects || []).slice(0, 5);
  const unpaidInvoices = (data?.unpaidInvoicesList || []).slice(0, 5);

  const summaryStats = [
    {
      label: bi('Total Leads', 'Total Leads'),
      value: String(kpi.totalLeads ?? 0),
      hint: bi(`${kpi.followUpPending ?? 0} perlu follow-up`, `${kpi.followUpPending ?? 0} need follow-up`),
      path: '/admin/leads',
      accent: 'text-[#171E24]',
    },
    {
      label: bi('Pending Demo Requests', 'Pending Demo Requests'),
      value: String(kpi.pendingDemoApprovals ?? 0),
      hint: bi('Menunggu persetujuan', 'Waiting approval'),
      path: '/admin/demo-approvals',
      accent: (kpi.pendingDemoApprovals ?? 0) > 0 ? 'text-[#2F70F2]' : 'text-[#171E24]',
    },
    {
      label: bi('Active Demo Codes', 'Active Demo Codes'),
      value: String(kpi.activeDemoCodes ?? 0),
      hint: bi('Kode demo aktif', 'Active access codes'),
      path: '/admin/demo-codes',
      accent: 'text-emerald-700',
    },
    {
      label: bi('Expired Demo Codes', 'Expired Demo Codes'),
      value: String(kpi.expiredDemoCodes ?? 0),
      hint: bi('Perlu follow-up WA', 'Ready for follow-up'),
      path: '/admin/demo-codes',
      accent: (kpi.expiredDemoCodes ?? 0) > 0 ? 'text-amber-700' : 'text-[#171E24]',
    },
    {
      label: bi('Total Customers', 'Total Customers'),
      value: String(kpi.totalCustomers ?? kpi.totalClients ?? 0),
      hint: bi('Klien terdaftar', 'Registered customers'),
      path: '/admin/clients',
      accent: 'text-[#171E24]',
    },
    {
      label: bi('Total Active Projects', 'Total Active Projects'),
      value: String(kpi.activeProjects ?? 0),
      hint: bi(`${kpi.unpaidInvoices ?? 0} tagihan aktif`, `${kpi.unpaidInvoices ?? 0} unpaid invoices`),
      path: '/admin/projects',
      accent: 'text-[#2F70F2]',
    },
  ];

  // Preserved direct routes for /admin/calendar and /admin/reports
  if (activeTab === 'schedule') {
    return (
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Jadwal', 'Schedule')}
          </h1>
          <button
            type="button"
            onClick={() => onNavigate('/admin/dashboard')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] cursor-pointer"
          >
            &larr; {bi('Kembali ke Beranda', 'Back to Home')}
          </button>
        </div>
        <Suspense fallback={<div className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />}>
          <CalendarView onToast={(title, msg) => onToast?.(title, msg, 'success')} />
        </Suspense>
      </div>
    );
  }

  if (activeTab === 'reports') {
    return (
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Laporan', 'Reports')}
          </h1>
          <button
            type="button"
            onClick={() => onNavigate('/admin/dashboard')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] cursor-pointer"
          >
            &larr; {bi('Kembali ke Beranda', 'Back to Home')}
          </button>
        </div>
        <Suspense fallback={<div className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />}>
          <ReportsView />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Clean Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Beranda', 'Home')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Ringkasan leads, proyek, dan tagihan yang perlu ditangani hari ini.',
              'Summary of leads, projects, and invoices needing attention today.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadDashboard({ force: true })}
          disabled={loading}
          aria-label={bi('Muat ulang', 'Refresh')}
          title={bi('Muat ulang', 'Refresh')}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-[#F0F7FF] text-slate-600 hover:text-[#171E24] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 h-28 animate-pulse" />
          ))}
        </div>
      ) : fetchError && !data ? (
        <div className="bg-white rounded-xl border border-amber-200 p-6 text-center space-y-3">
          <p className="text-sm text-slate-700">{fetchError}</p>
          <button
            type="button"
            onClick={() => loadDashboard({ force: true })}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
          >
            {bi('Coba Lagi', 'Try Again')}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 6 Essential CRM & Operations KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
            {summaryStats.map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => onNavigate(card.path)}
                className="bg-white rounded-xl border border-slate-200 hover:border-[#2F70F2]/50 p-4 sm:p-5 text-left transition-colors cursor-pointer min-h-[104px]"
              >
                <span className="text-xs font-medium text-slate-500 block">{card.label}</span>
                <span className={`font-heading font-extrabold text-2xl sm:text-3xl tabular-nums mt-1 block ${card.accent}`}>
                  {card.value}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block truncate">{card.hint}</span>
              </button>
            ))}
          </div>

          {/* Pending Demo Requests (only visible when there is something waiting) */}
          {pendingDemos.length > 0 && (
            <section className="bg-white rounded-xl border border-blue-200 overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-blue-100 bg-[#F0F7FF] flex items-center justify-between gap-2">
                <h2 className="font-heading font-bold text-sm text-[#171E24]">
                  {bi('Permintaan Demo Baru', 'New Demo Requests')} ({pendingDemos.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/demo-approvals')}
                  className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {bi('Tinjau Semua', 'Review All')}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {pendingDemos.map((req) => (
                  <div key={req.id} className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171E24] truncate">{req.fullName}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {req.demoName} · {req.businessName || req.whatsapp}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/demo-approvals')}
                      className="shrink-0 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer"
                    >
                      {bi('Tinjau', 'Review')}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Primary Worklist: Leads Needing Follow-Up */}
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="font-heading font-bold text-sm text-[#171E24]">
                {bi('Leads Perlu Dihubungi', 'Leads Needing Follow-Up')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('/admin/leads')}
                className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
              >
                {bi('Lihat Semua', 'View All')}
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {followUpLeads.length === 0 ? (
                <p className="px-5 py-6 text-xs text-slate-500">
                  {bi('Semua leads sudah ditindaklanjuti.', 'All leads have been followed up.')}
                </p>
              ) : (
                followUpLeads.map((lead) => {
                  const isDemoLead = resolveLeadDemoCategory(lead).isDemoRequest;
                  const waUrl = buildQuickLeadWaUrl(lead, lang);
                  return (
                    <div
                      key={lead.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#171E24] truncate">{lead.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {lead.demoName || lead.serviceInterest || '-'} · {getSimpleLeadStatusLabel(lead.status, lang)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isDemoLead ? (
                          <button
                            type="button"
                            onClick={() => {
                              const q = (lead.demoRequestId || lead.email || lead.name || '').trim();
                              onNavigate(
                                q
                                  ? `/admin/demo-approvals?search=${encodeURIComponent(q)}`
                                  : '/admin/demo-approvals'
                              );
                            }}
                            className="flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {bi('Konfirmasi & Kode Demo', 'Approve & Demo Code')}
                          </button>
                        ) : waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            {bi('Hubungi via WhatsApp', 'Contact via WhatsApp')}
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => onNavigate(`/admin/leads/${lead.id}`)}
                          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#171E24] text-xs font-semibold cursor-pointer"
                        >
                          {bi('Buka', 'Open')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Compact Proyek & Keuangan Snapshot */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <h2 className="font-heading font-bold text-sm text-[#171E24]">
                  {bi('Proyek Berjalan', 'Active Projects')}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/projects')}
                  className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {bi('Lihat Semua', 'View All')}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {activeProjects.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-slate-500">
                    {bi('Belum ada proyek yang sedang berjalan.', 'No active projects right now.')}
                  </p>
                ) : (
                  activeProjects.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onNavigate(`/admin/projects/${project.id}`)}
                      className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#171E24] truncate">{project.name}</p>
                        <p className="text-xs text-slate-500 truncate">{project.clientName}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-[#2F70F2] tabular-nums">
                        {project.progressPercentage ?? 0}%
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <h2 className="font-heading font-bold text-sm text-[#171E24]">
                  {bi('Tagihan Belum Lunas', 'Unpaid Invoices')}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/finance')}
                  className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {bi('Lihat Semua', 'View All')}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {unpaidInvoices.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-slate-500">
                    {bi('Tidak ada tagihan yang belum lunas.', 'No unpaid invoices.')}
                  </p>
                ) : (
                  unpaidInvoices.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                      className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#171E24] truncate">{inv.clientName}</p>
                        <p className="text-xs text-slate-500 truncate">{inv.invoiceNumber || inv.id}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-red-600 tabular-nums">
                        {formatRupiah(inv.amount)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

