import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  RefreshCw,
  Search,
  Share2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  CommissionStatus,
  MarketingAccountPublic,
  MarketingCommission,
  MarketingCommissionPayment,
} from '../../types';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { useLanguage } from '../../i18n';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

interface MarketingClientRow {
  id: string;
  date: string;
  clientName: string;
  service: string;
  status: string;
  commissionStatus: string;
  commissionAmount: number;
  source: string;
}

interface MarketingDashboardPayload {
  profile: MarketingAccountPublic;
  metrics: {
    totalClicks: number;
    totalLeads: number;
    totalDemoRequests: number;
    totalConvertedClients: number;
    totalTransactionValue: number;
    totalCommission: number;
    pendingCommission: number;
    approvedCommission: number;
    paidCommission: number;
    cancelledCommission: number;
    commissionRate: number;
  };
  clientRows: MarketingClientRow[];
  commissions: MarketingCommission[];
  payments: MarketingCommissionPayment[];
}

interface MarketingDashboardProps {
  token: string;
  user: MarketingAccountPublic;
  onLogout: () => void;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  logoVersion: number;
}

const formatIdr = (amount: number): string =>
  `Rp ${Math.round(Number(amount) || 0).toLocaleString('id-ID')}`;

const getCommissionBadgeClass = (status: string): string => {
  switch (status as CommissionStatus) {
    case 'Paid':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Approved':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Pending':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Cancelled':
    case 'Refunded':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
};

export const MarketingDashboard: React.FC<MarketingDashboardProps> = ({
  token,
  user,
  onLogout,
  onNavigate,
  onToast,
  logoVersion,
}) => {
  const { bi, formatDate, translateStatus } = useLanguage();
  const [data, setData] = useState<MarketingDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeTab, setActiveTab] = useState<'clients' | 'commissions' | 'payments'>('clients');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/marketing/dashboard', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401 || res.status === 403) {
        onToast(
          bi('Sesi Berakhir', 'Session Expired'),
          bi(
            'Silakan masuk kembali ke Dashboard Pemasaran.',
            'Please sign in again to the Marketing Dashboard.'
          ),
          'error'
        );
        onLogout();
        return;
      }
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data) {
        setData(json.data);
      } else {
        onToast(
          bi('Gagal Memuat', 'Load Failed'),
          json?.error || bi('Tidak dapat memuat data dashboard.', 'Unable to load dashboard data.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan Jaringan', 'Network Error'),
        bi('Gagal terhubung ke server Smart Tech.', 'Unable to connect to the Smart Tech server.'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [token, onLogout, onToast, bi]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleLogoutClick = async () => {
    try {
      await fetch('/api/marketing/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      // Ignore network failure on logout
    }
    onLogout();
  };

  const profile = data?.profile || user;
  const referralLink =
    profile.referralLink || `https://www.smarttechindo.com/?ref=${profile.referralCode}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(referralLink);
      setCopiedLink(true);
      onToast(bi('Tautan Referral Disalin', 'Referral Link Copied'), referralLink);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      onToast(bi('Salin Manual', 'Copy Manually'), referralLink, 'info');
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard?.writeText(profile.referralCode);
      setCopiedCode(true);
      onToast(bi('Kode Referral Disalin', 'Referral Code Copied'), profile.referralCode);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      onToast(bi('Kode Referral', 'Referral Code'), profile.referralCode, 'info');
    }
  };

  const filteredClients = useMemo(() => {
    const rows = data?.clientRows || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.clientName.toLowerCase().includes(q) ||
        r.service.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [data?.clientRows, searchQuery]);

  const metrics = data?.metrics || {
    totalClicks: 0,
    totalLeads: 0,
    totalDemoRequests: 0,
    totalConvertedClients: 0,
    totalTransactionValue: 0,
    totalCommission: 0,
    pendingCommission: 0,
    approvedCommission: 0,
    paidCommission: 0,
    cancelledCommission: 0,
    commissionRate: 10,
  };

  return (
    <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] font-body antialiased">
      {/* Header */}
      <header className="bg-[#171E24] text-white border-b border-white/10 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#172554] ring-1 ring-white/15 flex items-center justify-center p-1.5 shrink-0">
              <img
                src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
                alt="Smart Tech"
                width="36"
                height="36"
                decoding="async"
                className="w-full h-full object-contain"
                onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
              />
            </div>
            <div className="min-w-0">
              <span className="font-heading font-bold text-sm sm:text-base text-white block truncate">
                {bi('Dashboard Pemasaran', 'Marketing Dashboard')}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                Smart Tech Digital Indonesia
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitcher variant="dark" size="sm" />
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-white">{profile.name}</p>
              <p className="text-[11px] font-mono text-blue-soft">{profile.referralCode}</p>
            </div>
            <button
              type="button"
              onClick={fetchDashboard}
              disabled={loading}
              aria-label={bi('Muat ulang data', 'Refresh data')}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">{bi('Muat Ulang', 'Refresh')}</span>
            </button>
            <button
              type="button"
              onClick={handleLogoutClick}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-white/10 hover:bg-rose-500/80 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{bi('Keluar', 'Sign Out')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Personal Referral Link Card */}
        <section className="bg-navy text-white rounded-2xl p-6 sm:p-7 shadow-md border border-slate-800">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#00D2D3] font-semibold">
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {bi(
                    `Tautan Referral Pribadi · Komisi ${metrics.commissionRate}%`,
                    `Personal Referral Link · ${metrics.commissionRate}% Commission`
                  )}
                </span>
              </span>
              <h1 className="font-heading font-extrabold text-xl sm:text-2xl text-white">
                {bi(`Halo, ${profile.name}`, `Hello, ${profile.name}`)}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {bi(
                  'Bagikan tautan referral di bawah kepada calon klien. Sistem otomatis mencatat atribusi referral selama 30 hari di setiap formulir demo, konsultasi, penawaran, dan layanan.',
                  'Share your referral link below with prospective clients. The system automatically tracks referral attribution for 30 days across all demo, consultation, quotation, and service forms.'
                )}
              </p>
            </div>

            <div className="bg-white/5 border border-white/15 rounded-xl p-4 space-y-3 lg:min-w-[420px]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase text-slate-400 block">
                    {bi('Kode Referral Unik', 'Unique Referral Code')}
                  </span>
                  <span className="font-mono font-extrabold text-lg text-white tracking-wider">
                    {profile.referralCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedCode ? bi('Tersalin', 'Copied') : bi('Salin Kode', 'Copy Code')}
                  </span>
                </button>
              </div>

              <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={referralLink}
                  aria-label={bi('Tautan Referral Pribadi', 'Personal Referral Link')}
                  className="flex-1 bg-slate-900/70 border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-blue-soft select-all focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="min-h-[38px] px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>
                    {copiedLink
                      ? bi('Tautan Tersalin', 'Link Copied')
                      : bi('Salin Tautan Referral', 'Copy Referral Link')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Funnel & Commission Metrics Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
              {bi('Total Klik Referral', 'Total Referral Clicks')}
            </span>
            <span className="font-heading font-bold text-2xl text-navy tabular-nums">
              {metrics.totalClicks}
            </span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
              {bi('Total Prospek Masuk', 'Total Incoming Leads')}
            </span>
            <span className="font-heading font-bold text-2xl text-navy tabular-nums">
              {metrics.totalLeads}
            </span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
              {bi('Permintaan Demo', 'Demo Requests')}
            </span>
            <span className="font-heading font-bold text-2xl text-blue tabular-nums">
              {metrics.totalDemoRequests}
            </span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
              {bi('Klien Terkonversi', 'Converted Clients')}
            </span>
            <span className="font-heading font-bold text-2xl text-emerald-600 tabular-nums">
              {metrics.totalConvertedClients}
            </span>
          </div>
          <div className="col-span-2 sm:col-span-2 lg:col-span-1 bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
              {bi('Nilai Transaksi Klien', 'Client Transaction Value')}
            </span>
            <span className="font-heading font-bold text-lg sm:text-xl text-navy tabular-nums">
              {formatIdr(metrics.totalTransactionValue)}
            </span>
          </div>
        </section>

        {/* Commission Balance Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-xl border border-blue-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-blue font-semibold block mb-1">
              {bi('Total Komisi', 'Total Commission')} ({metrics.commissionRate}%)
            </span>
            <span className="font-heading font-extrabold text-xl text-navy tabular-nums">
              {formatIdr(metrics.totalCommission)}
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">
              {bi(
                'Dari pembayaran bersih yang diterima perusahaan',
                'Based on net payments received by the company'
              )}
            </span>
          </div>
          <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-amber-700 font-semibold block mb-1">
              {bi('Komisi Menunggu', 'Pending Commission')}
            </span>
            <span className="font-heading font-extrabold text-xl text-amber-700 tabular-nums">
              {formatIdr(metrics.pendingCommission)}
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">
              {bi('Menunggu persetujuan Admin', 'Awaiting Admin approval')}
            </span>
          </div>
          <div className="bg-white rounded-xl border border-indigo-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-indigo-700 font-semibold block mb-1">
              {bi('Komisi Disetujui', 'Approved Commission')}
            </span>
            <span className="font-heading font-extrabold text-xl text-indigo-700 tabular-nums">
              {formatIdr(metrics.approvedCommission)}
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">
              {bi('Siap masuk jadwal pencairan', 'Ready for payout schedule')}
            </span>
          </div>
          <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase text-emerald-700 font-semibold block mb-1">
              {bi('Komisi Dibayarkan', 'Paid Commission')}
            </span>
            <span className="font-heading font-extrabold text-xl text-emerald-700 tabular-nums">
              {formatIdr(metrics.paidCommission)}
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">
              {bi('Sudah ditransfer ke rekening Anda', 'Transferred to your account')}
            </span>
          </div>
        </section>

        {/* Tabs Navigation */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('clients')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === 'clients'
                    ? 'bg-[#2F70F2] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {bi('Calon Klien & Prospek', 'Prospects & Leads')} ({data?.clientRows.length || 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('commissions')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === 'commissions'
                    ? 'bg-[#2F70F2] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>
                  {bi('Rincian Komisi', 'Commission Details')} ({data?.commissions.length || 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === 'payments'
                    ? 'bg-[#2F70F2] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>
                  {bi('Riwayat Pencairan', 'Payout History')} ({data?.payments.length || 0})
                </span>
              </button>
            </div>

            {activeTab === 'clients' && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={bi('Cari nama klien atau layanan...', 'Search client name or service...')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-navy focus:outline-none focus:border-blue"
                />
              </div>
            )}
          </div>

          {loading && !data ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {bi('Memuat data performa referral Anda...', 'Loading your referral performance data...')}
            </div>
          ) : activeTab === 'clients' ? (
            filteredClients.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {bi(
                  'Belum ada calon klien yang masuk melalui tautan referral Anda.',
                  'No prospects have signed up via your referral link yet.'
                )}
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredClients.map((row) => (
                    <div key={row.id} className="p-4 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-navy text-sm">{row.clientName}</p>
                          <p className="text-slate-500">{row.service}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getCommissionBadgeClass(
                            row.commissionStatus
                          )}`}
                        >
                          {translateStatus(row.commissionStatus)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span className="font-mono">{formatDate(row.date)}</span>
                        <span>
                          {bi('Status:', 'Status:')} {translateStatus(row.status)}
                        </span>
                        <span className="font-mono font-bold text-navy">
                          {row.commissionAmount > 0 ? formatIdr(row.commissionAmount) : '-'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[11px] text-slate-500">
                      <tr>
                        <th className="px-4 py-3">{bi('Tanggal', 'Date')}</th>
                        <th className="px-4 py-3">{bi('Nama Klien', 'Client Name')}</th>
                        <th className="px-4 py-3">{bi('Layanan', 'Service')}</th>
                        <th className="px-4 py-3">{bi('Status', 'Status')}</th>
                        <th className="px-4 py-3 text-right">{bi('Komisi', 'Commission')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredClients.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                            {formatDate(row.date)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-navy block">{row.clientName}</span>
                            <span className="text-[11px] text-slate-500">{row.source}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{row.service}</td>
                          <td className="px-4 py-3">
                            <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]">
                              {translateStatus(row.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {row.commissionAmount > 0 && (
                                <span className="font-mono font-bold text-navy tabular-nums">
                                  {formatIdr(row.commissionAmount)}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getCommissionBadgeClass(
                                  row.commissionStatus
                                )}`}
                              >
                                {translateStatus(row.commissionStatus)}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )
          ) : activeTab === 'commissions' ? (
            (data?.commissions || []).length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {bi(
                  'Belum ada komisi tercatat. Komisi otomatis dihitung ketika pembayaran klien diterima perusahaan.',
                  'No commissions recorded yet. Commissions are automatically calculated when client payments are received.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[11px] text-slate-500">
                    <tr>
                      <th className="px-4 py-3">{bi('Tanggal', 'Date')}</th>
                      <th className="px-4 py-3">{bi('Klien & Transaksi', 'Client & Transaction')}</th>
                      <th className="px-4 py-3 text-right">{bi('Pembayaran Bersih', 'Net Payment')}</th>
                      <th className="px-4 py-3 text-right">{bi('Tarif', 'Rate')}</th>
                      <th className="px-4 py-3 text-right">{bi('Komisi', 'Commission')}</th>
                      <th className="px-4 py-3">{bi('Status', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.commissions || []).map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                          {formatDate(c.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-navy block">
                            {c.clientName || c.clientId || '-'}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {c.paymentStageLabel || c.invoiceId || c.orderId || c.transactionRef}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {formatIdr(c.netPaymentReceived)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">{c.commissionRate}%</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-navy tabular-nums">
                          {formatIdr(c.commissionAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${getCommissionBadgeClass(
                              c.status
                            )}`}
                          >
                            {translateStatus(c.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (data?.payments || []).length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {bi(
                'Belum ada riwayat pencairan komisi ke akun Anda.',
                'No commission payout history recorded for your account yet.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[11px] text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{bi('ID Pencairan', 'Payout ID')}</th>
                    <th className="px-4 py-3">{bi('Tanggal', 'Date')}</th>
                    <th className="px-4 py-3">{bi('Metode & Referensi', 'Method & Reference')}</th>
                    <th className="px-4 py-3 text-right">{bi('Jumlah Dibayar', 'Amount Paid')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.payments || []).map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-blue">{p.id}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{p.paymentDate}</td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-navy block">{p.paymentMethod}</span>
                        {p.referenceNumber && (
                          <span className="text-[11px] font-mono text-slate-500">
                            Ref: {p.referenceNumber}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        {formatIdr(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
