import React, { Suspense, useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import type { DashboardSummary } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

export type OverviewSubTab = 'summary' | 'schedule' | 'reports';

interface DashboardViewProps {
  initialTab?: OverviewSubTab;
  onNavigate: (path: string) => void;
  onToast?: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onLogoUpdated?: (newVersion: number) => void;
  logoVersion?: number;
}

// Lazy-load secondary tabs so Beranda initial load only fetches its lightweight summary
const CalendarView = React.lazy(() =>
  import('./CalendarView').then((m) => ({ default: m.CalendarView }))
);
const ReportsView = React.lazy(() =>
  import('./ReportsView').then((m) => ({ default: m.ReportsView }))
);

function formatRupiah(amount: number): string {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  initialTab = 'summary',
  onNavigate,
  onToast,
}) => {
  const { bi, formatDate, translateStatus } = useLanguage();
  const [activeTab, setActiveTab] = useState<OverviewSubTab>(initialTab);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Single lightweight API call for Beranda — no redundant /api/command/overview fetch
  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const dashRes = await adminFetch('/api/admin/dashboard');
      const json = await dashRes.json().catch(() => null);
      if (dashRes.ok && json?.success && json?.data) {
        setData(json.data);
      } else if (dashRes.status !== 401) {
        setFetchError(
          json?.error ||
            bi(
              'Gagal memuat ringkasan Beranda. Silakan coba lagi.',
              'Failed to load Home summary. Please try again.'
            )
        );
      }
    } catch {
      setFetchError(
        bi(
          'Koneksi ke server terputus saat memuat Beranda.',
          'Connection to server lost while loading Home.'
        )
      );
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
    totalConsultations: 0,
    newConsultations: 0,
  };

  const pendingDemos = (data?.pendingDemoRequests || []).slice(0, 5);
  const followUpLeads = (data?.followUpLeads || []).slice(0, 5);
  const activeProjects = (data?.activeProjects || []).slice(0, 5);
  const unpaidInvoices = (data?.unpaidInvoicesList || []).slice(0, 5);
  const recentActivity = (data?.recentActivity || []).slice(0, 6);

  const handleTabSwitch = (tab: OverviewSubTab) => {
    setActiveTab(tab);
    if (tab === 'summary') onNavigate('/admin/dashboard');
    if (tab === 'schedule') onNavigate('/admin/calendar');
    if (tab === 'reports') onNavigate('/admin/reports');
  };

  const summaryStats = [
    {
      label: bi('Permintaan Baru', 'New Requests'),
      value: String((kpi.newLeads ?? 0) + (kpi.pendingDemoApprovals ?? 0)),
      hint: bi(
        `${kpi.pendingDemoApprovals ?? 0} demo · ${kpi.newLeads ?? 0} pelanggan`,
        `${kpi.pendingDemoApprovals ?? 0} demo · ${kpi.newLeads ?? 0} leads`
      ),
      path: (kpi.pendingDemoApprovals ?? 0) > 0 ? '/admin/demo-approvals' : '/admin/leads?filter=new',
      accent: 'text-[#2F70F2]',
    },
    {
      label: bi('Perlu Dihubungi', 'Need Follow-Up'),
      value: String(kpi.followUpPending ?? kpi.unfollowedLeads ?? 0),
      hint: bi('Menunggu tindak lanjut', 'Awaiting follow-up'),
      path: '/admin/leads?filter=followup',
      accent: (kpi.followUpPending ?? 0) > 0 ? 'text-amber-700' : 'text-[#171E24]',
    },
    {
      label: bi('Proyek Berjalan', 'Active Projects'),
      value: String(kpi.activeProjects ?? 0),
      hint: bi('Sedang dikerjakan', 'Currently in progress'),
      path: '/admin/projects',
      accent: 'text-[#171E24]',
    },
    {
      label: bi('Tagihan Belum Dibayar', 'Unpaid Invoices'),
      value: String(kpi.unpaidInvoices ?? 0),
      hint: formatRupiah(kpi.pendingInvoicesAmount ?? 0),
      path: '/admin/finance',
      accent: (kpi.unpaidInvoices ?? 0) > 0 ? 'text-red-600' : 'text-[#171E24]',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-h1 text-[#171E24] font-heading">{bi('Beranda', 'Home')}</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {bi(
              'Ringkasan pekerjaan penting hari ini dari data asli sistem.',
              'Summary of today’s key operational tasks from live data.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div
            role="tablist"
            aria-label={bi('Bagian Beranda', 'Home Sections')}
            className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg"
          >
            {(
              [
                ['summary', bi('Ringkasan', 'Summary')],
                ['schedule', bi('Jadwal', 'Schedule')],
                ['reports', bi('Laporan', 'Reports')],
              ] as Array<[OverviewSubTab, string]>
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={activeTab === tabKey}
                onClick={() => handleTabSwitch(tabKey)}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tabKey
                    ? 'bg-[#2F70F2] text-white'
                    : 'text-slate-600 hover:text-[#171E24]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'summary' && (
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              aria-label={bi('Muat ulang', 'Refresh')}
              title={bi('Muat ulang', 'Refresh')}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-[#F0F7FF] text-slate-600 hover:text-[#171E24] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Secondary lazy-loaded tabs */}
      {activeTab === 'schedule' && (
        <Suspense fallback={<div className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />}>
          <CalendarView onToast={(title, msg) => onToast?.(title, msg, 'success')} />
        </Suspense>
      )}
      {activeTab === 'reports' && (
        <Suspense fallback={<div className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />}>
          <ReportsView />
        </Suspense>
      )}

      {/* Main Beranda Summary */}
      {activeTab === 'summary' && (
        <>
          {loading && !data ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 h-28 animate-pulse" />
              ))}
            </div>
          ) : fetchError && !data ? (
            <div className="bg-white rounded-xl border border-amber-200 p-6 text-center space-y-3">
              <p className="text-sm text-slate-700">{fetchError}</p>
              <button
                type="button"
                onClick={loadDashboard}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
              >
                {bi('Coba Lagi', 'Try Again')}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 4 Key Numbers Only */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {summaryStats.map((card) => (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => onNavigate(card.path)}
                    className="bg-white rounded-xl border border-slate-200 hover:border-[#2F70F2]/50 p-4 sm:p-5 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-500 block">{card.label}</span>
                    <span className={`font-heading font-extrabold text-2xl sm:text-3xl tabular-nums mt-1 block ${card.accent}`}>
                      {card.value}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1 block truncate">{card.hint}</span>
                  </button>
                ))}
              </div>

              {/* Verified Payment Strip */}
              <div className="bg-white rounded-xl border border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-500 block">
                    {bi('Pembayaran Diterima (Terverifikasi)', 'Verified Payments Received')}
                  </span>
                  <span className="font-heading font-extrabold text-xl text-emerald-700 tabular-nums">
                    {formatRupiah(kpi.collectedRevenue ?? kpi.totalRevenue ?? 0)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/finance')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer self-start sm:self-auto"
                >
                  <span>{bi('Buka Keuangan', 'Open Finance')}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Two-column operational focus */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* 1. Permintaan Customer Baru */}
                <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="font-heading font-bold text-sm text-[#171E24]">
                      {bi('Permintaan Demo Menunggu', 'Pending Demo Requests')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/demo-approvals')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                    >
                      {bi('Lihat Semua', 'View All')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {pendingDemos.length === 0 ? (
                      <p className="px-5 py-6 text-xs text-slate-500">
                        {bi('Tidak ada permintaan demo yang menunggu persetujuan.', 'No pending demo requests.')}
                      </p>
                    ) : (
                      pendingDemos.map((req) => (
                        <div key={req.id} className="px-5 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#171E24] truncate">{req.fullName}</p>
                            <p className="text-xs text-slate-500 truncate">
                              {req.demoName} · {req.businessName || req.whatsapp}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNavigate('/admin/demo-approvals')}
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-[#F0F7FF] text-[#2F70F2] text-xs font-semibold cursor-pointer hover:bg-blue-100"
                          >
                            {bi('Tinjau', 'Review')}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* 2. Customer Perlu Ditindaklanjuti */}
                <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="font-heading font-bold text-sm text-[#171E24]">
                      {bi('Perlu Dihubungi', 'Follow-Up Needed')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/leads')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                    >
                      {bi('Buka Pelanggan', 'Open Customers')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {followUpLeads.length === 0 ? (
                      <p className="px-5 py-6 text-xs text-slate-500">
                        {bi('Semua pelanggan sudah ditindaklanjuti.', 'All customers have been followed up.')}
                      </p>
                    ) : (
                      followUpLeads.map((lead) => (
                        <div key={lead.id} className="px-5 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#171E24] truncate">{lead.name}</p>
                            <p className="text-xs text-slate-500 truncate">
                              {lead.demoName || lead.serviceInterest || lead.source} · {translateStatus(lead.status)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNavigate(`/admin/leads/${lead.id}`)}
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#171E24] text-xs font-semibold cursor-pointer"
                          >
                            {bi('Buka', 'Open')}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* 3. Proyek Sedang Berjalan */}
                <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="font-heading font-bold text-sm text-[#171E24]">
                      {bi('Proyek Berjalan', 'Active Projects')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/projects')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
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
                          className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 cursor-pointer"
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

                {/* 4. Tagihan Belum Dibayar */}
                <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="font-heading font-bold text-sm text-[#171E24]">
                      {bi('Tagihan Belum Dibayar', 'Unpaid Invoices')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/finance')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                    >
                      {bi('Lihat Semua', 'View All')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {unpaidInvoices.length === 0 ? (
                      <p className="px-5 py-6 text-xs text-slate-500">
                        {bi('Tidak ada tagihan yang tertunggak.', 'No unpaid invoices.')}
                      </p>
                    ) : (
                      unpaidInvoices.map((inv) => (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                          className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 cursor-pointer"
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

              {/* Aktivitas Penting Terbaru */}
              <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100">
                  <h2 className="font-heading font-bold text-sm text-[#171E24]">
                    {bi('Aktivitas Terbaru', 'Recent Activity')}
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {recentActivity.length === 0 ? (
                    <p className="px-5 py-6 text-xs text-slate-500">
                      {bi('Belum ada aktivitas tercatat.', 'No recent activity recorded.')}
                    </p>
                  ) : (
                    recentActivity.map((act) => (
                      <div key={act.id} className="px-5 py-3 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#171E24]">{act.action}</p>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{act.details}</p>
                        </div>
                        <span className="shrink-0 text-[11px] font-mono text-slate-400">
                          {formatDate(act.timestamp)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
};
