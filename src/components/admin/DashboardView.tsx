import React, { useState, useEffect } from 'react';
import type { DashboardSummary, LeadAnalyticsData } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';

interface DashboardViewProps {
  onNavigate: (path: string) => void;
  onLogoUpdated: (newVersion: number) => void;
  logoVersion: number;
}

type DatePreset = 'all' | 'today' | '7d' | '30d' | 'month' | 'custom';

function formatDateInput(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onLogoUpdated,
  logoVersion,
}) => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<LeadAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Analytics date range filter
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');

  // Logo upload state
  const [selectedLogoBase64, setSelectedLogoBase64] = useState<string | null>(null);
  const [logoFileDetails, setLogoFileDetails] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const fetchDashboard = async () => {
    try {
      const [dashRes, analyticsRes] = await Promise.all([
        adminFetch('/api/admin/dashboard'),
        adminFetch('/api/admin/leads/analytics'),
      ]);
      const dashJson = await dashRes.json();
      const analyticsJson = await analyticsRes.json();
      if (dashJson.success && dashJson.data) {
        setData(dashJson.data);
      }
      if (analyticsJson.success && analyticsJson.data) {
        setAnalytics(analyticsJson.data);
      }
    } catch {
      // handled gracefully by empty/fallback state
    } finally {
      setLoading(false);
    }
  };

  const fetchFilteredAnalytics = async (from?: string, to?: string) => {
    setAnalyticsLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await adminFetch(`/api/admin/leads/analytics?${params.toString()}`);
      const json = await res.json();
      if (json.success && json.data) {
        setAnalytics(json.data);
      }
    } catch {
      // ignore transient error
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleSelectPreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setCustomFrom('');
      setCustomTo('');
      fetchFilteredAnalytics();
    } else if (preset === 'today') {
      const today = formatDateInput(now);
      setCustomFrom(today);
      setCustomTo(today);
      fetchFilteredAnalytics(today, today);
    } else if (preset === '7d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      const from = formatDateInput(start);
      const to = formatDateInput(now);
      setCustomFrom(from);
      setCustomTo(to);
      fetchFilteredAnalytics(from, to);
    } else if (preset === '30d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      const from = formatDateInput(start);
      const to = formatDateInput(now);
      setCustomFrom(from);
      setCustomTo(to);
      fetchFilteredAnalytics(from, to);
    } else if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const from = formatDateInput(start);
      const to = formatDateInput(now);
      setCustomFrom(from);
      setCustomTo(to);
      fetchFilteredAnalytics(from, to);
    }
  };

  const handleApplyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    setDatePreset('custom');
    fetchFilteredAnalytics(customFrom || undefined, customTo || undefined);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setSelectedLogoBase64(base64);
      setLogoFileDetails(`${file.name} (${Math.round(file.size / 1024)} KB)`);
      setUploadFeedback(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLogo = async () => {
    if (!selectedLogoBase64) return;
    setIsUploadingLogo(true);
    setUploadFeedback(null);

    try {
      const res = await adminFetch('/api/upload-logo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: selectedLogoBase64 }),
      });

      const resData = await res.json();
      if (resData.success) {
        setUploadFeedback({
          type: 'success',
          msg: `Berhasil! Logo baru tersimpan di ${resData.filePath}. Seluruh logo website telah diperbarui.`,
        });
        onLogoUpdated(Date.now());
      } else {
        setUploadFeedback({
          type: 'error',
          msg: `Gagal: ${resData.error || 'Terjadi kesalahan sistem'}`,
        });
      }
    } catch {
      setUploadFeedback({
        type: 'error',
        msg: 'Koneksi gagal saat mengunggah logo.',
      });
    } finally {
      setIsUploadingLogo(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue"></div>
      </div>
    );
  }

  const kpi = data?.kpi || {
    totalLeads: 0,
    unfollowedLeads: 0,
    unreadNotifications: 0,
    totalConsultations: 0,
    newConsultations: 0,
    activeClients: 0,
    pendingProposals: 0,
    activeProjects: 0,
    unpaidInvoices: 0,
    estimatedRevenue: 0,
    collectedRevenue: 0,
  };

  const renderHorizontalBars = (
    items: Array<{ label: string; count: number }>,
    emptyText: string,
    barColor: string
  ) => {
    if (!items || items.length === 0) {
      return <p className="text-xs text-slate-400 py-6 text-center">{emptyText}</p>;
    }
    const maxVal = Math.max(...items.map((i) => i.count), 1);
    const total = items.reduce((s, i) => s + i.count, 0) || 1;
    return (
      <div className="space-y-3">
        {items.slice(0, 6).map((item) => {
          const widthPct = Math.max(6, Math.round((item.count / maxVal) * 100));
          const sharePct = Math.round((item.count / total) * 100);
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-navy truncate">{item.label}</span>
                <span className="font-mono text-slate-600 shrink-0">
                  {item.count} <span className="text-slate-400">({sharePct}%)</span>
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const dailyMax = Math.max(...(analytics?.dailyTrend || []).map((d) => d.count), 1);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-navy to-blue-900 p-6 md:p-8 rounded-2xl text-white shadow-md">
        <div>
          <span className="text-xs font-mono font-semibold tracking-wider text-blue-soft uppercase">
            Smart Tech CRM &amp; Management Hub
          </span>
          <h2 className="text-2xl md:text-3xl font-heading font-extrabold mt-1">
            Analitik Leads &amp; Operasional Bisnis
          </h2>
          <p className="text-blue-soft text-sm mt-1 max-w-2xl">
            Pantau akuisisi leads secara real-time, lakukan tindak lanjut digital terukur, dan kelola eksekusi proyek hingga pelunasan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => onNavigate('/admin/leads')}
            className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all cursor-pointer border border-white/20"
          >
            <span className="material-symbols-outlined text-lg">groups</span>
            <span>Kelola Leads ({kpi.unfollowedLeads || 0} Baru)</span>
          </button>
          <button
            onClick={() => onNavigate('/admin/leads/new')}
            className="inline-flex items-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">person_add</span>
            <span>Input Lead</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          LEAD GENERATION ANALYTICS (100% REAL DATABASE METRICS)
      ===================================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <span className="font-mono text-[11px] text-blue font-semibold uppercase tracking-wider">
              Analitik Lead Generation Real-Time
            </span>
            <h3 className="font-heading font-bold text-xl text-navy mt-0.5">
              Performa Akuisisi &amp; Konversi Leads
            </h3>
          </div>

          {/* Date Range Filter */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'Semua'],
                ['today', 'Hari Ini'],
                ['7d', '7 Hari'],
                ['30d', '30 Hari'],
                ['month', 'Bulan Ini'],
              ] as Array<[DatePreset, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectPreset(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  datePreset === key
                    ? 'bg-navy text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}

            <form onSubmit={handleApplyCustomRange} className="flex items-center gap-1.5 ml-1">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-mono text-navy"
                aria-label="Tanggal mulai"
              />
              <span className="text-slate-400 text-xs">–</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-mono text-navy"
                aria-label="Tanggal akhir"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold cursor-pointer"
              >
                Filter
              </button>
            </form>
          </div>
        </div>

        {/* 8 Core Lead Metrics Grid */}
        <div className={`grid grid-cols-2 sm:grid-cols-4 gap-4 transition-opacity ${analyticsLoading ? 'opacity-60' : 'opacity-100'}`}>
          <div className="p-4 rounded-xl bg-ice border border-slate-200">
            <span className="block font-mono text-[10px] text-slate-500 uppercase">Total Leads (Rentang)</span>
            <span className="font-heading font-extrabold text-2xl text-navy mt-1 block">
              {analytics?.totals.totalLeads ?? 0}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200">
            <span className="block font-mono text-[10px] text-blue uppercase">Leads Hari Ini</span>
            <span className="font-heading font-extrabold text-2xl text-blue mt-1 block">
              {analytics?.totals.todayLeads ?? 0}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-ice border border-slate-200">
            <span className="block font-mono text-[10px] text-slate-500 uppercase">Leads Minggu Ini</span>
            <span className="font-heading font-extrabold text-2xl text-navy mt-1 block">
              {analytics?.totals.weekLeads ?? 0}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-ice border border-slate-200">
            <span className="block font-mono text-[10px] text-slate-500 uppercase">Leads Bulan Ini</span>
            <span className="font-heading font-extrabold text-2xl text-navy mt-1 block">
              {analytics?.totals.monthLeads ?? 0}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200">
            <span className="block font-mono text-[10px] text-amber-800 uppercase">Belum Di-follow-up</span>
            <span className="font-heading font-extrabold text-2xl text-amber-600 mt-1 block">
              {analytics?.totals.unfollowedLeads ?? 0}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200">
            <span className="block font-mono text-[10px] text-emerald-800 uppercase">Leads Won</span>
            <span className="font-heading font-extrabold text-2xl text-emerald-600 mt-1 block">
              {analytics?.totals.wonLeads ?? 0}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-red-50/70 border border-red-200">
            <span className="block font-mono text-[10px] text-red-700 uppercase">Leads Lost</span>
            <span className="font-heading font-extrabold text-2xl text-red-600 mt-1 block">
              {analytics?.totals.lostLeads ?? 0}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-indigo-50/80 border border-indigo-200">
            <span className="block font-mono text-[10px] text-indigo-800 uppercase">Conversion Rate</span>
            <span className="font-heading font-extrabold text-2xl text-indigo-700 mt-1 block">
              {analytics?.totals.conversionRate ?? 0}%
            </span>
          </div>
        </div>

        {/* Daily Trend Bar Chart (Last 14 Days) */}
        <div className="p-5 rounded-xl bg-ice border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-heading font-bold text-sm text-navy">
              Tren Masuknya Leads (14 Hari Terakhir)
            </h4>
            <span className="font-mono text-[11px] text-slate-500">Data Database Langsung</span>
          </div>
          <div className="grid grid-cols-14 gap-1.5 items-end h-32 pt-4">
            {(analytics?.dailyTrend || []).map((day) => {
              const heightPct = day.count === 0 ? 4 : Math.max(14, Math.round((day.count / dailyMax) * 100));
              return (
                <div key={day.date} className="flex flex-col items-center justify-end h-full gap-1 group">
                  <span className="font-mono text-[10px] font-bold text-navy opacity-80">
                    {day.count > 0 ? day.count : ''}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      title={`${day.date}: ${day.count} leads`}
                      className={`w-full rounded-t-md transition-all ${
                        day.count > 0 ? 'bg-blue group-hover:bg-navy' : 'bg-slate-200'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[9px] text-slate-400">
                    {day.date.slice(8)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Visual Breakdown Charts: By Service, By Source, By Budget */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
            <h4 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
              <span className="material-symbols-outlined text-blue text-base">layers</span>
              <span>Leads Berdasarkan Layanan</span>
            </h4>
            {renderHorizontalBars(
              analytics?.byService || [],
              'Belum ada data layanan pada rentang ini.',
              'bg-blue'
            )}
          </div>

          <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
            <h4 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
              <span className="material-symbols-outlined text-indigo-600 text-base">hub</span>
              <span>Leads Berdasarkan Sumber</span>
            </h4>
            {renderHorizontalBars(
              analytics?.bySource || [],
              'Belum ada data sumber pada rentang ini.',
              'bg-indigo-600'
            )}
          </div>

          <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
            <h4 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-600 text-base">payments</span>
              <span>Leads Berdasarkan Anggaran</span>
            </h4>
            {renderHorizontalBars(
              analytics?.byBudget || [],
              'Belum ada data anggaran pada rentang ini.',
              'bg-emerald-600'
            )}
          </div>
        </div>
      </div>

      {/* Operational KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Permintaan Konsultasi
            </span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue flex items-center justify-center material-symbols-outlined text-lg">
              contact_support
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-navy">{kpi.newConsultations}</span>
            <span className="text-xs text-slate-500">dari {kpi.totalConsultations} total</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs">
            <button
              onClick={() => onNavigate('/admin/consultations')}
              className="text-blue font-semibold hover:underline cursor-pointer"
            >
              Kelola Permintaan &rarr;
            </button>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Proyek Berjalan
            </span>
            <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center material-symbols-outlined text-lg">
              rocket_launch
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-navy">{kpi.activeProjects}</span>
            <span className="text-xs text-slate-500">Proyek aktif</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs">
            <button
              onClick={() => onNavigate('/admin/projects')}
              className="text-blue font-semibold hover:underline cursor-pointer"
            >
              Lihat Proyek &rarr;
            </button>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Tagihan Menunggu
            </span>
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center material-symbols-outlined text-lg">
              receipt_long
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-navy">{kpi.unpaidInvoices}</span>
            <span className="text-xs text-slate-500">Perlu diproses</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs">
            <button
              onClick={() => onNavigate('/admin/invoices')}
              className="text-blue font-semibold hover:underline cursor-pointer"
            >
              Kelola Invoicing &rarr;
            </button>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Estimasi Revenue
            </span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center material-symbols-outlined text-lg">
              payments
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-navy truncate">
              Rp {(kpi.estimatedRevenue || 0).toLocaleString('id-ID')}
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs">
            <button
              onClick={() => onNavigate('/admin/reports')}
              className="text-blue font-semibold hover:underline cursor-pointer"
            >
              Lihat Laporan &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Grid: Recent Leads & Active Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Recent Leads */}
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading font-bold text-lg text-navy">
              Leads Masuk Terbaru
            </h3>
            <button
              onClick={() => onNavigate('/admin/leads')}
              className="text-xs font-mono text-blue hover:underline cursor-pointer"
            >
              Semua Leads &rarr;
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {(data?.recentLeads || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Belum ada leads masuk.
              </p>
            ) : (
              (data?.recentLeads || []).slice(0, 6).map((lead) => (
                <div key={lead.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-blue font-bold">{lead.id}</span>
                      <span className="font-semibold text-sm text-navy truncate">{lead.name}</span>
                      {lead.company && (
                        <span className="text-xs text-slate-400 truncate hidden sm:inline">
                          ({lead.company})
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 block truncate">
                      {lead.serviceInterest || lead.interestSource || 'Konsultasi Digital'} •{' '}
                      {lead.source}
                      {lead.budget ? ` • ${lead.budget}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-blue-soft text-blue font-semibold border border-blue-border">
                      {lead.status}
                    </span>
                    <button
                      onClick={() => onNavigate(`/admin/leads/${lead.id}`)}
                      className="p-1 rounded-lg text-slate-400 hover:text-navy cursor-pointer"
                      aria-label={`Buka lead ${lead.name}`}
                    >
                      <span className="material-symbols-outlined text-lg">chevron_right</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Active Projects Overview */}
        <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading font-bold text-lg text-navy">
              Proyek Aktif
            </h3>
            <button
              onClick={() => onNavigate('/admin/projects')}
              className="text-xs font-mono text-blue hover:underline cursor-pointer"
            >
              Semua Proyek &rarr;
            </button>
          </div>

          <div className="space-y-4">
            {(data?.activeProjects || []).slice(0, 3).map((p) => (
              <div key={p.id} className="p-4 rounded-xl border border-slate-100 bg-ice space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-heading font-bold text-sm text-navy">{p.title}</h4>
                    <span className="text-xs text-slate-500">{p.clientName}</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-blue">
                    {p.progressPercentage}%
                  </span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-blue h-full rounded-full"
                    style={{ width: `${p.progressPercentage}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Official Logo Upload & Live Replacement Widget */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-heading font-bold text-lg text-navy flex items-center gap-2">
              <span className="material-symbols-outlined text-blue">image</span>
              <span>Pengaturan &amp; Upload Logo Resmi Smart Tech</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbarui file visual logo Smart Tech di header, footer, mobile drawer, dan portal klien secara otomatis.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 font-semibold">
            Live Synced
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center p-4 bg-ice rounded-xl border border-slate-200">
            <span className="text-xs font-mono text-slate-500 mb-2">Pratinjau Logo Aktif:</span>
            <div className="w-24 h-24 rounded-2xl bg-navy p-3 flex items-center justify-center shadow-xs">
              <img
                src={selectedLogoBase64 || `/public/images/smart-tech-logo.png?v=${logoVersion}`}
                alt="Logo Preview"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
                }}
              />
            </div>
            {logoFileDetails && (
              <span className="text-[11px] font-mono text-blue mt-2 text-center">
                {logoFileDetails}
              </span>
            )}
          </div>

          <div className="md:col-span-8 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Pilih File Logo Baru (PNG / SVG / JPG):
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoFileChange}
                className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue file:text-white hover:file:bg-blue-hover file:cursor-pointer cursor-pointer border border-slate-200 rounded-lg p-1 bg-white"
              />
            </div>

            {uploadFeedback && (
              <div
                className={`text-xs p-3 rounded-lg border ${
                  uploadFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}
              >
                {uploadFeedback.msg}
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleSaveLogo}
                disabled={!selectedLogoBase64 || isUploadingLogo}
                className="bg-blue hover:bg-blue-hover text-white text-xs font-semibold px-5 py-2.5 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {isUploadingLogo ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-sm">
                      progress_activity
                    </span>
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">check</span>
                    <span>Terapkan Logo Baru</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
