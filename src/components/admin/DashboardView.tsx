import React, { useState, useEffect } from 'react';
import {
  Activity,
  Briefcase,
  CreditCard,
  Headset,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { CommandOverviewData, DashboardSummary } from '../../types';
import { adminFetch, getAdminUser, isSuperAdminUser } from '../../lib/adminAuthClient';
import { CalendarView } from './CalendarView';
import { ReportsView } from './ReportsView';
import { useLanguage } from '../../i18n';

export type OverviewSubTab = 'summary' | 'schedule' | 'reports';

interface DashboardViewProps {
  initialTab?: OverviewSubTab;
  onNavigate: (path: string) => void;
  onToast?: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onLogoUpdated?: (newVersion: number) => void;
  logoVersion?: number;
}

function buildWhatsAppHref(rawPhone: string, message: string): string {
  let digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function formatRupiahCompact(amount: number, isEn: boolean): string {
  if (!amount) return 'Rp 0';
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} ${isEn ? 'B' : 'M'}`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')} ${isEn ? 'M' : 'jt'}`;
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  initialTab = 'summary',
  onNavigate,
  onToast,
}) => {
  const { bi, isEn, formatDate, translateStatus, translateRole } = useLanguage();
  const [activeTab, setActiveTab] = useState<OverviewSubTab>(initialTab);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [commandData, setCommandData] = useState<CommandOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const currentUser = getAdminUser();
  const isSuperAdmin = isSuperAdminUser(currentUser);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const [dashRes, cmdRes] = await Promise.all([
        adminFetch('/api/admin/dashboard'),
        adminFetch('/api/command/overview'),
      ]);
      const [json, cmdJson] = await Promise.all([
        dashRes.json().catch(() => null),
        cmdRes.json().catch(() => null),
      ]);
      if (dashRes.ok && json?.success && json?.data) {
        setData(json.data);
      } else if (dashRes.status !== 401) {
        setFetchError(
          json?.error ||
            bi(
              'Gagal memuat ringkasan dashboard dari server. Periksa koneksi atau coba lagi.',
              'Failed to load dashboard summary from the server. Please check your connection and try again.'
            )
        );
      }
      if (cmdRes.ok && cmdJson?.success && cmdJson?.data) {
        setCommandData(cmdJson.data);
      }
    } catch {
      setFetchError(
        bi(
          'Koneksi ke server terputus saat memuat dashboard. Silakan coba lagi.',
          'Connection to the server was interrupted while loading the dashboard. Please try again.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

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

  const pendingDemos = data?.pendingDemoRequests || [];
  const followUpLeads = data?.followUpLeads || [];
  const pendingProposals = data?.pendingProposalsList || [];
  const activeProjects = data?.activeProjects || [];
  const unpaidInvoices = data?.unpaidInvoicesList || [];
  const recentActivity = data?.recentActivity || [];
  const upcomingEvents = data?.upcomingEvents || [];

  const handleTabSwitch = (tab: OverviewSubTab) => {
    setActiveTab(tab);
    if (tab === 'summary') onNavigate('/admin/dashboard');
    if (tab === 'schedule') onNavigate('/admin/calendar');
    if (tab === 'reports') onNavigate('/admin/reports');
  };

  const kpiCards = [
    {
      label: bi('Total Prospek', 'Total Leads'),
      value: String(kpi.totalLeads ?? 0),
      sub: bi('Seluruh prospek CRM', 'All CRM prospects'),
      path: '/admin/leads',
      accent: 'text-[#171E24]',
    },
    {
      label: bi('Leads Baru', 'New Leads'),
      value: String(kpi.newLeads ?? kpi.unfollowedLeads ?? 0),
      sub: bi('Belum dihubungi', 'Not contacted yet'),
      path: '/admin/leads?filter=new',
      accent: 'text-[#2F70F2]',
    },
    {
      label: bi('Follow-up Pending', 'Pending Follow-ups'),
      value: String(kpi.followUpPending ?? kpi.unfollowedLeads ?? 0),
      sub: bi('Perlu tindak lanjut', 'Requires follow-up'),
      path: '/admin/leads?filter=followup',
      accent: (kpi.followUpPending ?? 0) > 0 ? 'text-amber-700' : 'text-[#171E24]',
    },
    {
      label: bi('Demo Menunggu Persetujuan', 'Pending Demo Approvals'),
      value: String(kpi.pendingDemoApprovals ?? 0),
      sub: bi('Tinjau sebelum akses 168 jam', 'Review before 168h access'),
      path: '/admin/demo-approvals',
      accent: (kpi.pendingDemoApprovals ?? 0) > 0 ? 'text-amber-700' : 'text-[#171E24]',
    },
    {
      label: bi('Proposal Terkirim', 'Sent Proposals'),
      value: String(kpi.pendingProposals ?? 0),
      sub: bi('Menunggu keputusan klien', 'Awaiting client decision'),
      path: '/admin/proposals',
      accent: 'text-[#171E24]',
    },
    {
      label: bi('Proyek Aktif', 'Active Projects'),
      value: String(kpi.activeProjects ?? 0),
      sub: bi('Sedang berjalan', 'Currently in progress'),
      path: '/admin/projects',
      accent: 'text-[#2F70F2]',
    },
    {
      label: bi('Invoice Belum Dibayar', 'Unpaid Invoices'),
      value: String(kpi.unpaidInvoices ?? 0),
      sub:
        (kpi.pendingInvoicesAmount ?? 0) > 0
          ? formatRupiahCompact(kpi.pendingInvoicesAmount ?? 0, isEn)
          : bi('Tidak ada tunggakan', 'No overdue balance'),
      path: '/admin/finance',
      accent: (kpi.unpaidInvoices ?? 0) > 0 ? 'text-red-600' : 'text-[#171E24]',
    },
    {
      label: bi('Pendapatan', 'Revenue'),
      value: formatRupiahCompact(kpi.collectedRevenue ?? kpi.totalRevenue ?? 0, isEn),
      sub: bi('Pembayaran terverifikasi', 'Verified payments'),
      path: '/admin/finance',
      accent: 'text-emerald-700',
    },
  ];

  const co = commandData?.companyOverview;
  const crm = commandData?.salesAndCrm;
  const svc = commandData?.clientService;
  const fin = commandData?.finance;
  const team = commandData?.teamPerformance;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header & Integrated Overview Sub-Navigation (Ringkasan / Jadwal / Laporan) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-bold text-[#2F70F2]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>SMARTTECH CENTRAL COMMAND</span>
            </span>
            {isSuperAdmin && (
              <span className="px-2 py-0.5 rounded bg-[#172554] text-white font-mono text-[10px] font-bold">
                SUPER ADMIN
              </span>
            )}
          </div>
          <h1 className="type-h1 text-[#171E24] font-heading">
            {bi('Ringkasan Operasional', 'Overview')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {bi(
              'Pusat kendali operasional PT. SmartTech Digital Indonesia: seluruh metrik bersumber langsung dari database & API produksi.',
              'Operational command center for PT. SmartTech Digital Indonesia: all metrics are sourced directly from production database & APIs.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={bi('Bagian Ringkasan', 'Overview Sections')}
          className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start sm:self-auto"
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
              className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tabKey
                  ? 'bg-[#2F70F2] text-white'
                  : 'text-slate-600 hover:text-[#171E24]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-tab: Jadwal Penting (Integrated Calendar) */}
      {activeTab === 'schedule' && (
        <CalendarView
          onToast={(title, msg) => onToast?.(title, msg, 'success')}
        />
      )}

      {/* Sub-tab: Laporan Bisnis (Integrated Reports) */}
      {activeTab === 'reports' && <ReportsView />}

      {/* Sub-tab: Ringkasan Control Center */}
      {activeTab === 'summary' && (
        <>
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200 p-4 h-[108px] animate-pulse"
                />
              ))}
            </div>
          ) : fetchError && !data ? (
            <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-2xl">cloud_off</span>
              </div>
              <h2 className="font-heading font-bold text-base text-[#171E24]">
                {bi(
                  'Data Dashboard Sementara Tidak Tersedia',
                  'Dashboard Data Temporarily Unavailable'
                )}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                {fetchError}
              </p>
              <button
                type="button"
                onClick={() => loadDashboard()}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                {bi('Coba Lagi', 'Try Again')}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {fetchError && (
                <div
                  role="alert"
                  className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 text-xs text-amber-900">
                    <span className="material-symbols-outlined text-base text-amber-700 shrink-0 mt-0.5">
                      warning
                    </span>
                    <span>{fetchError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadDashboard()}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    {bi('Coba Lagi', 'Try Again')}
                  </button>
                </div>
              )}

              {/* 0. SMARTTECH CENTRAL COMMAND — 5 EXECUTIVE PILLARS (REAL DB DATA) */}
              {commandData && (
                <section aria-label={bi('5 Pilar SmartTech Central Command', 'SmartTech Central Command 5 Pillars')} className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* A. Company Overview */}
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-[#2F70F2]" />
                          <h2 className="font-heading font-bold text-sm text-[#171E24]">
                            {bi('A. Ringkasan Perusahaan', 'A. Company Overview')}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/clients')}
                          className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                        >
                          {bi('Manajemen Klien', 'Client Management')} &rarr;
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Total Klien', 'Total Clients')}</span>
                          <span className="font-heading font-extrabold text-base text-[#171E24] tabular-nums">
                            {co?.totalClients ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Klien Aktif / Baru', 'Active / New')}</span>
                          <span className="font-heading font-extrabold text-base text-[#2F70F2] tabular-nums">
                            {co?.activeClients ?? 0} / {co?.newClients ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Proyek (Jalan/Selesai)', 'Projects (Act/Done)')}</span>
                          <span className="font-heading font-extrabold text-base text-[#171E24] tabular-nums">
                            {co?.totalProjects ?? 0} ({co?.activeProjects ?? 0}/{co?.completedProjects ?? 0})
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Terlambat / Staf', 'Overdue / Staff')}</span>
                          <span className={`font-heading font-extrabold text-base tabular-nums ${(co?.overdueProjects ?? 0) > 0 ? 'text-red-600' : 'text-[#171E24]'}`}>
                            {co?.overdueProjects ?? 0} / {co?.totalStaffUsers ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* B. Sales & CRM */}
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-[#2F70F2]" />
                          <h2 className="font-heading font-bold text-sm text-[#171E24]">
                            {bi('B. Penjualan & CRM', 'B. Sales & CRM')}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/leads')}
                          className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                        >
                          {bi('Prospek & Demo', 'Leads & Demo')} &rarr;
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Total / Baru Hari Ini', 'Total / New Today')}</span>
                          <span className="font-heading font-extrabold text-base text-[#171E24] tabular-nums">
                            {crm?.totalLeads ?? 0} / {crm?.newLeadsToday ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Tindak Lanjut / Menang', 'Follow-Up / Won')}</span>
                          <span className="font-heading font-extrabold text-base text-[#2F70F2] tabular-nums">
                            {crm?.inFollowUpLeads ?? 0} / {crm?.wonLeads ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Demo (Pengajuan/Tunggu)', 'Demo (Req/Pending)')}</span>
                          <span className="font-heading font-extrabold text-base text-amber-700 tabular-nums">
                            {crm?.totalDemoRequests ?? 0} / {crm?.pendingDemoApprovals ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Aktif/Exp & Konversi', 'Active/Exp & Conv.')}</span>
                          <span className="font-heading font-extrabold text-base text-emerald-700 tabular-nums">
                            {crm?.activeDemoSessions ?? 0}/{crm?.expiredDemoSessions ?? 0} · {crm?.leadConversionRate ?? 0}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* C. Client Service */}
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Headset className="w-4 h-4 text-[#2F70F2]" />
                          <h2 className="font-heading font-bold text-sm text-[#171E24]">
                            {bi('C. Layanan Pelanggan', 'C. Client Service')}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/support')}
                          className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                        >
                          {bi('Pusat Bantuan', 'Support Center')} &rarr;
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Tiket Baru / Blm PIC', 'New / Unassigned')}</span>
                          <span className="font-heading font-extrabold text-base text-[#2F70F2] tabular-nums">
                            {svc?.submittedTickets ?? 0} / {svc?.unassignedTickets ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Diproses / Selesai', 'In Progress / Done')}</span>
                          <span className="font-heading font-extrabold text-base text-[#171E24] tabular-nums">
                            {svc?.inProgressTickets ?? 0} / {svc?.resolvedTickets ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Prioritas Tinggi', 'High Priority')}</span>
                          <span className={`font-heading font-extrabold text-base tabular-nums ${(svc?.urgentHighTickets ?? 0) > 0 ? 'text-red-600' : 'text-[#171E24]'}`}>
                            {svc?.urgentHighTickets ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Rata-rata Respon / Sesi', 'Avg Response / View')}</span>
                          <span className="font-heading font-extrabold text-base text-[#171E24] tabular-nums">
                            {svc?.avgFirstResponseMinutes ?? 0}m · {svc?.activeImpersonations ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* D. Finance */}
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-[#2F70F2]" />
                          <h2 className="font-heading font-bold text-sm text-[#171E24]">
                            {bi('D. Keuangan', 'D. Finance')}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/finance')}
                          className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                        >
                          {bi('Monitor Keuangan', 'Finance Monitor')} &rarr;
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Total / Blm Bayar', 'Total / Unpaid')}</span>
                          <span className="font-heading font-extrabold text-base text-[#171E24] tabular-nums">
                            {fin?.totalInvoicesCount ?? 0} / {fin?.unpaidInvoicesCount ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Jatuh Tempo', 'Overdue')}</span>
                          <span className={`font-heading font-extrabold text-base tabular-nums ${(fin?.overdueInvoicesCount ?? 0) > 0 ? 'text-red-600' : 'text-[#171E24]'}`}>
                            {fin?.overdueInvoicesCount ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Pembayaran Masuk', 'Collected Revenue')}</span>
                          <span className="font-heading font-extrabold text-sm text-emerald-700 tabular-nums truncate block">
                            {formatRupiahCompact(fin?.combinedCollectedRevenue ?? 0, isEn)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80">
                          <span className="text-[11px] text-slate-500 block">{bi('Transaksi ArtoPay', 'ArtoPay Orders')}</span>
                          <span className="font-heading font-extrabold text-base text-[#2F70F2] tabular-nums">
                            {fin?.totalCheckoutOrders ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* E. Team Performance Summary */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#2F70F2]" />
                        <h2 className="font-heading font-bold text-sm text-[#171E24]">
                          {bi(
                            `E. Kinerja Tim (${team?.activeStaffUsers ?? 0} / ${team?.totalStaffUsers ?? 0} Aktif)`,
                            `E. Team Performance (${team?.activeStaffUsers ?? 0} / ${team?.totalStaffUsers ?? 0} Active)`
                          )}
                        </h2>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/activity')}
                          className="text-xs font-semibold text-slate-600 hover:text-[#2F70F2] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Activity className="w-3.5 h-3.5" />
                          <span>{bi('Monitor Aktivitas', 'Activity Monitor')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/team')}
                          className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                        >
                          {bi('Detail Tim', 'Team Detail')} &rarr;
                        </button>
                      </div>
                    </div>
                    {(team?.members || []).length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">
                        {bi(
                          'Belum ada anggota staf internal atau tim proyek yang terdaftar. Tambahkan melalui menu Akses Pengguna & Peran.',
                          'No internal staff or project team members registered yet. Add members via User & Role Access.'
                        )}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                              <th className="py-2 pr-3 font-semibold">{bi('Staf / PIC', 'Staff / PIC')}</th>
                              <th className="py-2 px-3 font-semibold">{bi('Peran', 'Role')}</th>
                              <th className="py-2 px-3 font-semibold tabular-nums">{bi('Proyek', 'Projects')}</th>
                              <th className="py-2 px-3 font-semibold tabular-nums">{bi('Tugas Selesai/Tertunda', 'Tasks Done/Pending')}</th>
                              <th className="py-2 px-3 font-semibold tabular-nums">{bi('Pembaruan Proyek', 'Project Updates')}</th>
                              <th className="py-2 pl-3 font-semibold tabular-nums">{bi('Lewat Tenggat', 'Overdue')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(team?.members || []).slice(0, 6).map((m) => (
                              <tr key={m.email}>
                                <td className="py-2 pr-3 font-semibold text-[#171E24]">
                                  {m.name}
                                </td>
                                <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                                  {translateRole(m.role)}
                                </td>
                                <td className="py-2 px-3 tabular-nums">{m.assignedProjects}</td>
                                <td className="py-2 px-3 tabular-nums">
                                  {m.completedTasks} / {m.pendingTasks}
                                </td>
                                <td className="py-2 px-3 tabular-nums">{m.projectUpdatesCount}</td>
                                <td className={`py-2 pl-3 tabular-nums font-semibold ${m.overdueTasks > 0 ? 'text-red-600' : 'text-slate-600'}`}>
                                  {m.overdueTasks}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* 1. RINGKASAN BISNIS (8 Focused Decision Metrics) */}
              <section aria-label={bi('Ringkasan Bisnis', 'Business Summary')}>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  {kpiCards.map((card) => (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => onNavigate(card.path)}
                      className="text-left bg-white rounded-xl border border-slate-200 hover:border-[#2F70F2]/60 p-4 transition-colors cursor-pointer flex flex-col justify-between min-h-[108px]"
                    >
                      <span className="text-xs font-medium text-slate-500 leading-snug">
                        {card.label}
                      </span>
                      <span
                        className={`type-metric-sm font-heading font-extrabold tabular-nums mt-2 block truncate ${card.accent}`}
                      >
                        {card.value}
                      </span>
                      <span className="text-[11px] text-slate-500 mt-1 truncate block">
                        {card.sub}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* 2 & 3. DEMO APPROVAL QUEUE + LEADS NEEDING FOLLOW-UP */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <section className="lg:col-span-6 bg-white rounded-xl border border-slate-200 flex flex-col">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-heading font-bold text-base text-[#171E24]">
                        {bi('Pengajuan Demo Menunggu Persetujuan', 'Pending Demo Approval Requests')}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {pendingDemos.length > 0
                          ? bi(
                              `${pendingDemos.length} permintaan perlu ditinjau admin`,
                              `${pendingDemos.length} requests require admin review`
                            )
                          : bi(
                              'Semua permintaan demo sudah diproses',
                              'All demo requests have been processed'
                            )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/demo-approvals')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {bi('Lihat Semua', 'View All')}
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 flex-1">
                    {pendingDemos.length === 0 ? (
                      <div className="px-5 py-8 text-center space-y-2">
                        <p className="text-sm text-slate-500">
                          {bi(
                            'Tidak ada pengajuan demo yang menunggu persetujuan saat ini.',
                            'There are currently no pending demo approval requests.'
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/demo-approvals')}
                          className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                        >
                          {bi('Buka Daftar Pengajuan Demo', 'Open Demo Requests List')}
                        </button>
                      </div>
                    ) : (
                      pendingDemos.map((req) => (
                        <div
                          key={req.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#171E24] truncate">
                              {req.fullName}
                              {req.businessName ? (
                                <span className="font-normal text-slate-500">
                                  {' '}
                                  · {req.businessName}
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              {req.demoName} · {translateStatus(req.approvalStatus)} · {formatDate(req.registeredAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onNavigate('/admin/demo-approvals')}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {bi('Tinjau Pengajuan Demo', 'Review Demo Request')}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="lg:col-span-6 bg-white rounded-xl border border-slate-200 flex flex-col">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-heading font-bold text-base text-[#171E24]">
                        {bi('Leads yang Perlu Di-follow-up', 'Leads Requiring Follow-up')}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {bi(
                          'Prospek baru & belum mendapatkan tindak lanjut penjualan',
                          'New prospects awaiting sales follow-up'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/leads?filter=followup')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {bi('Lihat Semua', 'View All')}
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 flex-1">
                    {followUpLeads.length === 0 ? (
                      <div className="px-5 py-8 text-center text-sm text-slate-500">
                        {bi(
                          'Seluruh prospek prioritas telah ditindaklanjuti.',
                          'All priority leads have been followed up.'
                        )}
                      </div>
                    ) : (
                      followUpLeads.slice(0, 5).map((lead) => (
                        <div
                          key={lead.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#171E24] truncate">
                              {lead.name}
                              {lead.company ? (
                                <span className="font-normal text-slate-500">
                                  {' '}
                                  · {lead.company}
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              {lead.serviceInterest || lead.interestSource || bi('Konsultasi Digital', 'Digital Consultation')} ·{' '}
                              <span className="text-amber-700 font-medium">{translateStatus(lead.status)}</span> ·{' '}
                              {lead.source}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {lead.whatsapp && (
                              <a
                                href={buildWhatsAppHref(
                                  lead.whatsapp,
                                  bi(
                                    `Halo ${lead.name}, kami dari Smart Tech Digital Indonesia ingin menindaklanjuti kebutuhan ${lead.serviceInterest || 'digital bisnis Anda'}.`,
                                    `Hello ${lead.name}, we are from Smart Tech Digital Indonesia following up regarding your ${lead.serviceInterest || 'digital business requirements'}.`
                                  )
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors whitespace-nowrap"
                              >
                                WhatsApp
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => onNavigate(`/admin/leads/${lead.id}`)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-[#F0F7FF] text-[#171E24] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {bi('Hubungi Prospek', 'Contact Lead')}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>

              {/* 4, 5, 6. PROPOSALS + ACTIVE PROJECTS + UNPAID INVOICES */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <section className="lg:col-span-4 bg-white rounded-xl border border-slate-200 flex flex-col">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h2 className="font-heading font-bold text-base text-[#171E24]">
                      {bi('Proposal Menunggu Respons', 'Proposals Awaiting Response')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/proposals')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {bi('Semua', 'All')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 flex-1">
                    {pendingProposals.length === 0 ? (
                      <div className="px-5 py-7 text-center text-xs text-slate-500">
                        {bi(
                          'Tidak ada proposal yang menunggu persetujuan.',
                          'No proposals awaiting approval.'
                        )}
                      </div>
                    ) : (
                      pendingProposals.map((prop) => (
                        <div key={prop.id} className="px-5 py-3.5 space-y-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#171E24] truncate">
                              {prop.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {prop.clientCompany || prop.clientName} · {translateStatus(prop.status)}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono tabular-nums text-xs font-bold text-[#171E24]">
                              Rp {(prop.totalPrice || 0).toLocaleString('id-ID')}
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigate(`/admin/proposals/${prop.id}`)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                            >
                              {bi('Lihat Proposal', 'View Proposal')}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="lg:col-span-4 bg-white rounded-xl border border-slate-200 flex flex-col">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h2 className="font-heading font-bold text-base text-[#171E24]">
                      {bi('Proyek Sedang Berjalan', 'Active Projects')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/projects')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {bi('Semua', 'All')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 flex-1">
                    {activeProjects.length === 0 ? (
                      <div className="px-5 py-7 text-center text-xs text-slate-500">
                        {bi('Belum ada proyek aktif.', 'No active projects yet.')}
                      </div>
                    ) : (
                      activeProjects.slice(0, 4).map((p) => (
                        <div key={p.id} className="px-5 py-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-[#171E24] truncate">
                                {p.title}
                              </p>
                              <p className="text-xs text-slate-500 truncate mt-0.5">
                                {p.clientName} · {translateStatus(p.status)} · {p.deadline || '-'}
                              </p>
                            </div>
                            <span className="font-mono tabular-nums text-xs font-bold text-[#2F70F2] shrink-0">
                              {p.progressPercentage}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-[#2F70F2] h-full rounded-full"
                              style={{ width: `${p.progressPercentage}%` }}
                            />
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => onNavigate(`/admin/projects/${p.id}`)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                            >
                              {bi('Lihat Proyek', 'View Project')}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="lg:col-span-4 bg-white rounded-xl border border-slate-200 flex flex-col">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h2 className="font-heading font-bold text-base text-[#171E24]">
                      {bi('Invoice Belum Dibayar', 'Unpaid Invoices')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/finance')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {bi('Semua', 'All')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 flex-1">
                    {unpaidInvoices.length === 0 ? (
                      <div className="px-5 py-7 text-center text-xs text-slate-500">
                        {bi('Seluruh tagihan sudah lunas.', 'All invoices are paid.')}
                      </div>
                    ) : (
                      unpaidInvoices.map((inv) => (
                        <div key={inv.id} className="px-5 py-3.5 space-y-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#171E24] truncate">
                              {inv.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {inv.clientName} · {bi('Jatuh tempo', 'Due')}: {inv.dueDate || '-'}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono tabular-nums text-xs font-bold text-red-600">
                              Rp {(inv.amount || 0).toLocaleString('id-ID')}
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                            >
                              {bi('Lihat Invoice', 'View Invoice')}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>

              {/* 7. AKTIVITAS TERBARU & JADWAL PENTING */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h2 className="font-heading font-bold text-base text-[#171E24]">
                      {bi('Aktivitas Terbaru', 'Recent Activity')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin/activity')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {bi('Monitor Aktivitas', 'Activity Monitor')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {recentActivity.length === 0 ? (
                      <div className="px-5 py-7 text-center text-xs text-slate-500">
                        {bi('Belum ada catatan aktivitas terbaru.', 'No recent activity recorded yet.')}
                      </div>
                    ) : (
                      recentActivity.slice(0, 6).map((act) => (
                        <div
                          key={act.id}
                          className="px-5 py-3 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#171E24] truncate">
                              {act.action}
                              <span className="font-normal text-slate-400"> · {act.module}</span>
                            </p>
                            <p className="text-slate-600 mt-0.5 line-clamp-1">{act.details}</p>
                          </div>
                          <div className="text-right shrink-0 text-[11px] text-slate-400 font-mono tabular-nums">
                            <span className="block text-slate-600 font-sans font-medium">
                              {act.user}
                            </span>
                            <span>{formatDate(act.timestamp)}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h2 className="font-heading font-bold text-base text-[#171E24]">
                      {bi('Jadwal Penting', 'Important Schedule')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('schedule')}
                      className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {bi('Kelola Jadwal', 'Manage Schedule')}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {upcomingEvents.length === 0 ? (
                      <div className="px-5 py-7 text-center text-xs text-slate-500">
                        {bi('Belum ada agenda mendatang.', 'No upcoming events scheduled.')}
                      </div>
                    ) : (
                      upcomingEvents.slice(0, 5).map((ev) => (
                        <div
                          key={ev.id}
                          className="px-5 py-3 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#171E24] truncate">{ev.title}</p>
                            <p className="text-slate-500 mt-0.5 truncate">
                              {ev.type}
                              {ev.clientName ? ` · ${ev.clientName}` : ''} · {ev.location}
                            </p>
                          </div>
                          <div className="text-right shrink-0 font-mono tabular-nums text-[11px] text-[#2F70F2] font-semibold">
                            <span className="block">{ev.date}</span>
                            <span className="text-slate-500 font-normal">{ev.time}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
