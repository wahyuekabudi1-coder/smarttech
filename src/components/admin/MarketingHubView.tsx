import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  Search,
  Settings,
  Share2,
  UserCheck,
  UserX,
  Wallet,
} from 'lucide-react';
import type {
  CommissionStatus,
  MarketingAccountPublic,
  MarketingAccountStatus,
  MarketingCommission,
  MarketingCommissionPayment,
  MarketingPerformanceSummary,
  MarketingReferralEvent,
  ReferralSettings,
} from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';

interface ReferredLeadItem {
  id: string;
  name: string;
  company?: string;
  serviceInterest?: string;
  source: string;
  status: string;
  marketingId: string;
  marketingName: string;
  referralCode: string;
  referralSource: string;
  createdAt: string;
  clientId?: string;
}

interface ReferralEventWithMeta extends MarketingReferralEvent {
  marketingName?: string;
  leadName?: string;
  leadCompany?: string;
  leadStatus?: string;
  serviceInterest?: string;
}

interface CommissionWithMeta extends MarketingCommission {
  marketingName?: string;
}

interface AdminMarketingOverviewData {
  accounts: MarketingAccountPublic[];
  performance: MarketingPerformanceSummary[];
  referrals: ReferralEventWithMeta[];
  referredLeads: ReferredLeadItem[];
  commissions: CommissionWithMeta[];
  payments: MarketingCommissionPayment[];
  settings: ReferralSettings;
}

type HubTab =
  | 'list'
  | 'tracking'
  | 'performance'
  | 'commissions'
  | 'payments'
  | 'settings';

interface MarketingHubViewProps {
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const formatIdr = (amount: number): string =>
  `Rp ${Math.round(Number(amount) || 0).toLocaleString('id-ID')}`;

const getCommissionBadge = (status: CommissionStatus): string => {
  switch (status) {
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

export const MarketingHubView: React.FC<MarketingHubViewProps> = ({
  onNavigate,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('list');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminMarketingOverviewData | null>(null);

  // Filters
  const [accountSearch, setAccountSearch] = useState('');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [trackingMarketingId, setTrackingMarketingId] = useState('all');
  const [commMarketingId, setCommMarketingId] = useState('all');
  const [commStatusFilter, setCommStatusFilter] = useState('all');
  const [commSearch, setCommSearch] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create / Edit Account Modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<MarketingAccountPublic | null>(null);
  const [accountForm, setAccountForm] = useState({
    name: '',
    email: '',
    whatsapp: '',
    referralCode: '',
    password: '',
    status: 'active' as MarketingAccountStatus,
    notes: '',
  });
  const [savingAccount, setSavingAccount] = useState(false);

  // Commission cancel prompt modal
  const [cancelTargetComm, setCancelTargetComm] = useState<CommissionWithMeta | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [processingCommId, setProcessingCommId] = useState<string | null>(null);

  // Payment batch form
  const [payMarketingId, setPayMarketingId] = useState('');
  const [selectedCommIds, setSelectedCommIds] = useState<string[]>([]);
  const [payMethod, setPayMethod] = useState('Transfer Bank BCA');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payRefNumber, setPayRefNumber] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Settings form
  const [settingsForm, setSettingsForm] = useState({
    defaultCommissionRate: 10,
    attributionWindowDays: 30,
    allowManualReferralCode: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/marketing/overview');
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data) {
        setOverview(json.data);
        setSettingsForm({
          defaultCommissionRate: json.data.settings?.defaultCommissionRate ?? 10,
          attributionWindowDays: json.data.settings?.attributionWindowDays ?? 30,
          allowManualReferralCode: json.data.settings?.allowManualReferralCode !== false,
        });
        if (!payMarketingId && json.data.accounts?.length > 0) {
          setPayMarketingId(json.data.accounts[0].id);
        }
      }
    } catch {
      onToast('Error', 'Gagal memuat modul Marketing & Referral.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onToast, payMarketingId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleCopyReferral = async (text: string, code: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedCode(code);
      onToast('Link Referral Disalin', text);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      onToast('Link Referral', text, 'info');
    }
  };

  const openCreateModal = () => {
    setEditingAccount(null);
    setAccountForm({
      name: '',
      email: '',
      whatsapp: '',
      referralCode: '',
      password: '',
      status: 'active',
      notes: '',
    });
    setAccountModalOpen(true);
  };

  const openEditModal = (acc: MarketingAccountPublic) => {
    setEditingAccount(acc);
    setAccountForm({
      name: acc.name,
      email: acc.email,
      whatsapp: acc.whatsapp,
      referralCode: acc.referralCode,
      password: '',
      status: acc.status,
      notes: acc.notes || '',
    });
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingAccount) return;
    setSavingAccount(true);
    try {
      const url = editingAccount
        ? `/api/admin/marketing/accounts/${editingAccount.id}`
        : '/api/admin/marketing/accounts';
      const method = editingAccount ? 'PUT' : 'POST';
      const payload: Record<string, any> = {
        name: accountForm.name.trim(),
        email: accountForm.email.trim(),
        whatsapp: accountForm.whatsapp.trim(),
        status: accountForm.status,
        notes: accountForm.notes.trim(),
      };
      if (accountForm.referralCode.trim()) {
        payload.referralCode = accountForm.referralCode.trim().toUpperCase();
      }
      if (accountForm.password.trim()) {
        payload.password = accountForm.password.trim();
      }

      const res = await adminFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast('Berhasil', json.message || 'Akun marketing tersimpan.');
        setAccountModalOpen(false);
        await loadOverview();
      } else {
        onToast('Gagal', json?.error || 'Tidak dapat menyimpan akun marketing.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleToggleAccountStatus = async (acc: MarketingAccountPublic) => {
    const nextStatus: MarketingAccountStatus = acc.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await adminFetch(`/api/admin/marketing/accounts/${acc.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast(
          nextStatus === 'active' ? 'Akun Diaktifkan' : 'Akun Dinonaktifkan',
          `${acc.name} (${acc.referralCode})`
        );
        await loadOverview();
      } else {
        onToast('Gagal', json?.error || 'Tidak dapat mengubah status akun.', 'error');
      }
    } catch {
      onToast('Error', 'Terjadi kendala saat mengubah status akun.', 'error');
    }
  };

  const handleApproveCommission = async (comm: CommissionWithMeta) => {
    if (processingCommId) return;
    setProcessingCommId(comm.id);
    try {
      const res = await adminFetch(`/api/admin/marketing/commissions/${comm.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast('Komisi Disetujui', `${comm.id} (${formatIdr(comm.commissionAmount)})`);
        await loadOverview();
      } else {
        onToast('Gagal', json?.error || 'Gagal menyetujui komisi.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menyetujui komisi.', 'error');
    } finally {
      setProcessingCommId(null);
    }
  };

  const handleCancelCommissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetComm || processingCommId) return;
    setProcessingCommId(cancelTargetComm.id);
    try {
      const res = await adminFetch(
        `/api/admin/marketing/commissions/${cancelTargetComm.id}/cancel`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: cancelReason.trim() || 'Dibatalkan oleh Administrator',
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast('Komisi Dibatalkan', cancelTargetComm.id);
        setCancelTargetComm(null);
        setCancelReason('');
        await loadOverview();
      } else {
        onToast('Gagal', json?.error || 'Tidak dapat membatalkan komisi.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server.', 'error');
    } finally {
      setProcessingCommId(null);
    }
  };

  const handleExportCommissionCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const params = new URLSearchParams();
      if (commMarketingId !== 'all') params.set('marketingId', commMarketingId);
      if (commStatusFilter !== 'all') params.set('status', commStatusFilter);
      if (commSearch.trim()) params.set('search', commSearch.trim());
      const res = await adminFetch(`/api/admin/marketing/commissions/export?${params.toString()}`);
      if (!res.ok) {
        onToast('Gagal Ekspor', 'Tidak dapat mengunduh laporan komisi CSV.', 'error');
        return;
      }
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `smarttech-marketing-commissions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onToast('Ekspor Berhasil', 'Laporan komisi marketing berhasil diunduh.');
    } catch {
      onToast('Error', 'Gagal mengekspor CSV komisi.', 'error');
    } finally {
      setExportingCsv(false);
    }
  };

  const payableCommissions = useMemo(() => {
    if (!overview || !payMarketingId) return [];
    return overview.commissions.filter(
      (c) =>
        c.marketingId === payMarketingId &&
        (c.status === 'Approved' || c.status === 'Pending')
    );
  }, [overview, payMarketingId]);

  const selectedPayoutTotal = useMemo(() => {
    const idSet = new Set(selectedCommIds);
    return payableCommissions
      .filter((c) => idSet.has(c.id))
      .reduce((sum, c) => sum + c.commissionAmount, 0);
  }, [payableCommissions, selectedCommIds]);

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payMarketingId || selectedCommIds.length === 0 || submittingPayment) return;
    setSubmittingPayment(true);
    try {
      const res = await adminFetch('/api/admin/marketing/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          marketingId: payMarketingId,
          commissionIds: selectedCommIds,
          paymentDate: payDate,
          paymentMethod: payMethod,
          referenceNumber: payRefNumber.trim() || undefined,
          notes: payNotes.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast('Pembayaran Komisi Dicatat', json.message || 'Status komisi diperbarui menjadi Paid.');
        setSelectedCommIds([]);
        setPayRefNumber('');
        setPayNotes('');
        await loadOverview();
      } else {
        onToast('Gagal', json?.error || 'Gagal mencatat pembayaran komisi.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server.', 'error');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      const res = await adminFetch('/api/admin/marketing/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defaultCommissionRate: Number(settingsForm.defaultCommissionRate),
          attributionWindowDays: Number(settingsForm.attributionWindowDays),
          allowManualReferralCode: settingsForm.allowManualReferralCode,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast('Pengaturan Disimpan', json.message || 'Aturan komisi referral diperbarui.');
        await loadOverview();
      } else {
        onToast('Gagal', json?.error || 'Tidak dapat menyimpan pengaturan.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const accounts = overview?.accounts || [];
  const performance = overview?.performance || [];
  const perfById = useMemo(
    () => new Map(performance.map((p) => [p.account.id, p])),
    [performance]
  );

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return accounts.filter((a) => {
      if (accountStatusFilter !== 'all' && a.status !== accountStatusFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.referralCode.toLowerCase().includes(q)
      );
    });
  }, [accounts, accountSearch, accountStatusFilter]);

  const filteredReferredLeads = useMemo(() => {
    const list = overview?.referredLeads || [];
    if (trackingMarketingId === 'all') return list;
    return list.filter((l) => l.marketingId === trackingMarketingId);
  }, [overview?.referredLeads, trackingMarketingId]);

  const filteredReferrals = useMemo(() => {
    const list = overview?.referrals || [];
    if (trackingMarketingId === 'all') return list;
    return list.filter((r) => r.marketingId === trackingMarketingId);
  }, [overview?.referrals, trackingMarketingId]);

  const filteredCommissions = useMemo(() => {
    const list = overview?.commissions || [];
    const q = commSearch.trim().toLowerCase();
    return list.filter((c) => {
      if (commMarketingId !== 'all' && c.marketingId !== commMarketingId) return false;
      if (commStatusFilter !== 'all' && c.status !== commStatusFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.referralCode.toLowerCase().includes(q) ||
        (c.clientName || '').toLowerCase().includes(q) ||
        (c.marketingName || '').toLowerCase().includes(q) ||
        c.transactionRef.toLowerCase().includes(q)
      );
    });
  }, [overview?.commissions, commMarketingId, commStatusFilter, commSearch]);

  const summaryMetrics = useMemo(() => {
    const activeAccounts = accounts.filter((a) => a.status === 'active').length;
    const totalReferredLeads = overview?.referredLeads.length || 0;
    const pendingPlusApproved = (overview?.commissions || [])
      .filter((c) => c.status === 'Pending' || c.status === 'Approved')
      .reduce((s, c) => s + c.commissionAmount, 0);
    const paidTotal = (overview?.commissions || [])
      .filter((c) => c.status === 'Paid')
      .reduce((s, c) => s + c.commissionAmount, 0);
    return { activeAccounts, totalReferredLeads, pendingPlusApproved, paidTotal };
  }, [accounts, overview?.referredLeads, overview?.commissions]);

  const tabs: Array<{ id: HubTab; label: string }> = [
    { id: 'list', label: 'Marketing List' },
    { id: 'tracking', label: 'Referral Tracking' },
    { id: 'performance', label: 'Marketing Performance' },
    { id: 'commissions', label: 'Commission Management' },
    { id: 'payments', label: 'Commission Payment' },
    { id: 'settings', label: 'Referral Settings' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-navy flex items-center gap-2">
            <Share2 className="w-6 h-6 text-blue" aria-hidden="true" />
            <span>Marketing &amp; Referral ({settingsForm.defaultCommissionRate}%)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola akun tim marketing, kode referral unik otomatis, atribusi 30 hari, komisi pembayaran bersih, dan pencairan komisi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCommissionCsv}
            disabled={exportingCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-navy cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{exportingCsv ? 'Mengekspor...' : 'Ekspor Komisi CSV'}</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Akun Marketing</span>
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
            Akun Marketing Aktif
          </span>
          <span className="font-heading font-bold text-2xl text-navy tabular-nums">
            {summaryMetrics.activeAccounts}
          </span>
          <span className="text-[11px] text-slate-500 block">
            Dari {accounts.length} total akun
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
            Lead Referral Terlacak
          </span>
          <span className="font-heading font-bold text-2xl text-blue tabular-nums">
            {summaryMetrics.totalReferredLeads}
          </span>
          <span className="text-[11px] text-slate-500 block">Atribusi 30 hari aktif</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-amber-700 block mb-1">
            Komisi Pending &amp; Approved
          </span>
          <span className="font-heading font-bold text-xl sm:text-2xl text-amber-700 tabular-nums">
            {formatIdr(summaryMetrics.pendingPlusApproved)}
          </span>
          <span className="text-[11px] text-slate-500 block">Belum dicairkan</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-emerald-700 block mb-1">
            Total Komisi Dibayarkan
          </span>
          <span className="font-heading font-bold text-xl sm:text-2xl text-emerald-700 tabular-nums">
            {formatIdr(summaryMetrics.paidTotal)}
          </span>
          <span className="text-[11px] text-slate-500 block">Sudah berstatus Paid</span>
        </div>
      </div>

      {/* 6 Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-xs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#2F70F2] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-navy'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && !overview ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          Memuat data Marketing &amp; Referral...
        </div>
      ) : null}

      {/* TAB 1: MARKETING LIST */}
      {activeTab === 'list' && overview && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
                placeholder="Cari nama marketing, email, atau kode referral..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <select
              value={accountStatusFilter}
              onChange={(e) => setAccountStatusFilter(e.target.value as any)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredAccounts.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Belum ada akun marketing terdaftar. Klik &ldquo;Tambah Akun Marketing&rdquo; untuk membuat akun pertama.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-ice border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">Marketing</th>
                      <th className="p-3.5">Kontak</th>
                      <th className="p-3.5">Kode &amp; Link Referral</th>
                      <th className="p-3.5 text-center">Lead / Klien</th>
                      <th className="p-3.5 text-right">Total Komisi</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAccounts.map((acc) => {
                      const p = perfById.get(acc.id);
                      return (
                        <tr key={acc.id} className="hover:bg-ice/50">
                          <td className="p-3.5">
                            <span className="font-semibold text-navy text-sm block">{acc.name}</span>
                            <span className="font-mono text-[10px] text-slate-400">{acc.id}</span>
                          </td>
                          <td className="p-3.5">
                            <span className="block text-slate-700">{acc.email}</span>
                            <span className="font-mono text-[11px] text-emerald-700 block">
                              {acc.whatsapp || '-'}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-blue bg-blue-soft px-2 py-0.5 rounded border border-blue-border">
                                {acc.referralCode}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyReferral(acc.referralLink, acc.referralCode)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-navy cursor-pointer"
                                title="Salin link referral"
                              >
                                {copiedCode === acc.referralCode ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>Copy Link</span>
                              </button>
                            </div>
                          </td>
                          <td className="p-3.5 text-center font-mono">
                            <span className="font-bold text-navy">{p?.totalLeads || 0}</span>
                            <span className="text-slate-400"> / </span>
                            <span className="font-bold text-emerald-700">
                              {p?.totalConvertedClients || 0}
                            </span>
                          </td>
                          <td className="p-3.5 text-right font-mono font-bold text-navy tabular-nums">
                            {formatIdr(p?.totalCommission || 0)}
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold border ${
                                acc.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {acc.status === 'active' ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="p-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-navy cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleAccountStatus(acc)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  acc.status === 'active'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                {acc.status === 'active' ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5" />
                                    <span>Nonaktifkan</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>Aktifkan</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REFERRAL TRACKING */}
      {activeTab === 'tracking' && overview && (
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-navy">
              Filter Atribusi Marketing ({filteredReferredLeads.length} lead terlacak)
            </span>
            <select
              value={trackingMarketingId}
              onChange={(e) => setTrackingMarketingId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy bg-white"
            >
              <option value="all">Semua Marketing</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.referralCode})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-ice/60">
              <h3 className="font-heading font-bold text-sm text-navy">
                Lead &amp; Demo dari Referral Marketing
              </h3>
            </div>
            {filteredReferredLeads.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada lead masuk yang terhubung dengan kode referral.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">Tanggal</th>
                      <th className="p-3.5">Calon Klien</th>
                      <th className="p-3.5">Layanan &amp; Sumber</th>
                      <th className="p-3.5">Marketing &amp; Kode</th>
                      <th className="p-3.5">Atribusi</th>
                      <th className="p-3.5">Status CRM</th>
                      <th className="p-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReferredLeads.map((l) => (
                      <tr key={l.id} className="hover:bg-ice/50">
                        <td className="p-3.5 font-mono text-slate-600 whitespace-nowrap">
                          {new Date(l.createdAt).toLocaleDateString('id-ID')}
                        </td>
                        <td className="p-3.5">
                          <span className="font-semibold text-navy block">{l.name}</span>
                          <span className="text-[11px] text-slate-500">{l.company || '-'}</span>
                        </td>
                        <td className="p-3.5">
                          <span className="block text-navy font-medium">
                            {l.serviceInterest || '-'}
                          </span>
                          <span className="text-[11px] text-slate-500">{l.source}</span>
                        </td>
                        <td className="p-3.5">
                          <span className="font-semibold text-navy block">{l.marketingName}</span>
                          <span className="font-mono text-[11px] text-blue font-bold">
                            {l.referralCode}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono text-[11px] text-slate-600">
                          {l.referralSource}
                        </td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                            {l.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/admin/leads/${l.id}`)}
                            className="px-2.5 py-1 rounded-lg bg-ice hover:bg-blue hover:text-white border border-slate-200 text-xs font-semibold text-navy cursor-pointer"
                          >
                            Buka Lead
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-ice/60">
              <h3 className="font-heading font-bold text-sm text-navy">
                Log Klik &amp; Event Referral Terbaru ({filteredReferrals.length})
              </h3>
            </div>
            {filteredReferrals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada event klik atau registrasi referral.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3">Waktu</th>
                      <th className="p-3">Event</th>
                      <th className="p-3">Kode</th>
                      <th className="p-3">Halaman Asal</th>
                      <th className="p-3">Demo / Lead</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReferrals.slice(0, 60).map((ev) => (
                      <tr key={ev.id}>
                        <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                          {new Date(ev.createdAt).toLocaleString('id-ID')}
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-blue-soft text-blue font-mono text-[10px] font-semibold">
                            {ev.eventType}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-bold text-navy">{ev.referralCode}</td>
                        <td className="p-3 font-mono text-[11px] text-slate-600 truncate max-w-[220px]">
                          {ev.sourcePage || ev.landingPage || '-'}
                        </td>
                        <td className="p-3 text-slate-700">
                          {ev.leadName || ev.leadId || ev.demoSlug || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MARKETING PERFORMANCE */}
      {activeTab === 'performance' && overview && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-ice/60">
            <h3 className="font-heading font-bold text-sm text-navy">
              Ringkasan Performa Setiap Akun Marketing
            </h3>
          </div>
          {performance.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">Belum ada data performa.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                  <tr>
                    <th className="p-3.5">Marketing</th>
                    <th className="p-3.5 text-right">Klik</th>
                    <th className="p-3.5 text-right">Lead</th>
                    <th className="p-3.5 text-right">Demo</th>
                    <th className="p-3.5 text-right">Klien</th>
                    <th className="p-3.5 text-right">Nilai Transaksi</th>
                    <th className="p-3.5 text-right">Pending</th>
                    <th className="p-3.5 text-right">Approved</th>
                    <th className="p-3.5 text-right">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {performance.map((p) => (
                    <tr key={p.account.id} className="hover:bg-ice/50">
                      <td className="p-3.5">
                        <span className="font-semibold text-navy block">{p.account.name}</span>
                        <span className="font-mono text-[10px] text-blue font-bold">
                          {p.account.referralCode}
                        </span>
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums">{p.totalClicks}</td>
                      <td className="p-3.5 text-right font-mono tabular-nums font-semibold">
                        {p.totalLeads}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums">
                        {p.totalDemoRequests}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {p.totalConvertedClients}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums">
                        {formatIdr(p.totalTransactionValue)}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums text-amber-700">
                        {formatIdr(p.pendingCommission)}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums text-blue">
                        {formatIdr(p.approvedCommission)}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {formatIdr(p.paidCommission)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: COMMISSION MANAGEMENT */}
      {activeTab === 'commissions' && overview && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={commSearch}
                onChange={(e) => setCommSearch(e.target.value)}
                placeholder="Cari klien, marketing, kode referral, atau referensi..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <select
              value={commMarketingId}
              onChange={(e) => setCommMarketingId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy bg-white"
            >
              <option value="all">Semua Marketing</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.referralCode})
                </option>
              ))}
            </select>
            <select
              value={commStatusFilter}
              onChange={(e) => setCommStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Paid">Paid</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Refunded">Refunded</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredCommissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Belum ada catatan komisi yang cocok. Komisi otomatis terbentuk saat pembayaran klien diterima.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-ice border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">Komisi &amp; Tanggal</th>
                      <th className="p-3.5">Marketing</th>
                      <th className="p-3.5">Klien &amp; Invoice/Order</th>
                      <th className="p-3.5 text-right">Pembayaran Bersih</th>
                      <th className="p-3.5 text-right">Komisi</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCommissions.map((c) => (
                      <tr key={c.id} className="hover:bg-ice/50">
                        <td className="p-3.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-blue block">{c.id}</span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {new Date(c.createdAt).toLocaleDateString('id-ID')}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="font-semibold text-navy block">
                            {c.marketingName || c.marketingId}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {c.referralCode}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="font-semibold text-navy block">
                            {c.clientName || c.clientId || '-'}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 block">
                            {c.paymentStageLabel || c.invoiceId || c.orderId || c.transactionRef}
                          </span>
                          {c.cancelReason && (
                            <span className="text-[10px] text-rose-600 block">
                              Alasan: {c.cancelReason}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-right font-mono tabular-nums text-slate-700">
                          {formatIdr(c.netPaymentReceived)}
                        </td>
                        <td className="p-3.5 text-right font-mono tabular-nums font-bold text-navy">
                          {formatIdr(c.commissionAmount)}
                          <span className="block text-[10px] font-normal text-slate-400">
                            ({c.commissionRate}%)
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full border font-mono text-[10px] font-semibold ${getCommissionBadge(
                              c.status
                            )}`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {c.status === 'Pending' && (
                              <button
                                type="button"
                                disabled={processingCommId === c.id}
                                onClick={() => handleApproveCommission(c)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                              >
                                Approve
                              </button>
                            )}
                            {(c.status === 'Pending' || c.status === 'Approved') && (
                              <button
                                type="button"
                                disabled={processingCommId === c.id}
                                onClick={() => {
                                  setCancelTargetComm(c);
                                  setCancelReason('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                              >
                                Batalkan
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: COMMISSION PAYMENT */}
      {activeTab === 'payments' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitPayment}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Wallet className="w-5 h-5 text-blue" />
              <h3 className="font-heading font-bold text-base text-navy">
                Proses Pencairan Komisi Marketing
              </h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Pilih Akun Marketing
              </label>
              <select
                value={payMarketingId}
                onChange={(e) => {
                  setPayMarketingId(e.target.value);
                  setSelectedCommIds([]);
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-xs text-navy bg-white"
              >
                <option value="">-- Pilih Marketing --</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.referralCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-navy">
                  Komisi Siap Dibayar ({payableCommissions.length})
                </label>
                {payableCommissions.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCommIds(payableCommissions.map((c) => c.id))
                    }
                    className="text-[11px] font-semibold text-blue hover:underline cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                )}
              </div>
              {payableCommissions.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  Tidak ada komisi Pending/Approved untuk marketing ini.
                </div>
              ) : (
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {payableCommissions.map((c) => {
                    const checked = selectedCommIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex items-center justify-between gap-2 p-3 text-xs cursor-pointer hover:bg-slate-50"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedCommIds((prev) =>
                                prev.includes(c.id)
                                  ? prev.filter((id) => id !== c.id)
                                  : [...prev, c.id]
                              )
                            }
                            className="rounded border-slate-300 text-blue"
                          />
                          <span className="truncate">
                            <strong className="text-navy block truncate">
                              {c.clientName || c.invoiceId || c.id}
                            </strong>
                            <span className="font-mono text-[10px] text-slate-500">
                              {c.id} · {c.status}
                            </span>
                          </span>
                        </span>
                        <span className="font-mono font-bold text-navy shrink-0 tabular-nums">
                          {formatIdr(c.commissionAmount)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-900">
                Total Akan Dibayarkan:
              </span>
              <span className="font-heading font-extrabold text-lg text-emerald-700 tabular-nums">
                {formatIdr(selectedPayoutTotal)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-navy mb-1">Tanggal Bayar</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-navy"
                />
              </div>
              <div>
                <label className="block font-semibold text-navy mb-1">Metode Transfer</label>
                <input
                  type="text"
                  required
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Nomor Referensi Transfer (Opsional)
              </label>
              <input
                type="text"
                value={payRefNumber}
                onChange={(e) => setPayRefNumber(e.target.value)}
                placeholder="Misal: TRF-BCA-20261215"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono text-navy"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Catatan</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Pencairan komisi periode..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy"
              />
            </div>

            <button
              type="submit"
              disabled={selectedCommIds.length === 0 || submittingPayment}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {submittingPayment
                ? 'Memproses Pembayaran...'
                : `Catat Pembayaran Komisi (${selectedCommIds.length} Item)`}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-ice/60">
              <h3 className="font-heading font-bold text-sm text-navy">
                Riwayat Pembayaran Komisi ({overview.payments.length})
              </h3>
            </div>
            {overview.payments.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Belum ada pembayaran komisi yang dicatat.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">ID</th>
                      <th className="p-3.5">Marketing</th>
                      <th className="p-3.5">Tanggal &amp; Metode</th>
                      <th className="p-3.5 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3.5 font-mono font-bold text-blue">{p.id}</td>
                        <td className="p-3.5">
                          <span className="font-semibold text-navy block">{p.marketingName}</span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {p.commissionIds.length} komisi
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="font-mono block text-navy">{p.paymentDate}</span>
                          <span className="text-[11px] text-slate-500">
                            {p.paymentMethod}
                            {p.referenceNumber ? ` · Ref: ${p.referenceNumber}` : ''}
                          </span>
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                          {formatIdr(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: REFERRAL SETTINGS */}
      {activeTab === 'settings' && overview && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Settings className="w-5 h-5 text-blue" />
            <div>
              <h3 className="font-heading font-bold text-base text-navy">
                Pengaturan Sistem Referral &amp; Komisi
              </h3>
              <p className="text-xs text-slate-500">
                Konfigurasi persentase komisi standar (default 10%) dan masa atribusi 30 hari.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Persentase Komisi Default (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                required
                value={settingsForm.defaultCommissionRate}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    defaultCommissionRate: Number(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm font-mono font-bold text-navy focus:outline-none focus:border-blue"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Komisi = {settingsForm.defaultCommissionRate}% × Pembayaran Bersih Diterima
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Masa Berlaku Atribusi Link (Hari)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                required
                value={settingsForm.attributionWindowDays}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    attributionWindowDays: Number(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm font-mono font-bold text-navy focus:outline-none focus:border-blue"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Standar: 30 hari sejak calon klien membuka link referral
              </span>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-navy cursor-pointer p-3 rounded-xl bg-ice border border-slate-200">
            <input
              type="checkbox"
              checked={settingsForm.allowManualReferralCode}
              onChange={(e) =>
                setSettingsForm((prev) => ({
                  ...prev,
                  allowManualReferralCode: e.target.checked,
                }))
              }
              className="rounded border-slate-300 text-blue"
            />
            <span>
              Izinkan calon klien memasukkan kode referral marketing secara manual pada formulir publik
            </span>
          </label>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Referral'}
            </button>
          </div>
        </form>
      )}

      {/* Create / Edit Marketing Account Modal */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171E24]/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-ice/60">
              <h3 className="font-heading font-bold text-base text-navy">
                {editingAccount
                  ? `Edit Akun Marketing — ${editingAccount.name}`
                  : 'Tambah Akun Marketing Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="text-xs font-semibold text-slate-500 hover:text-navy cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-navy mb-1">Nama Marketing *</label>
                  <input
                    type="text"
                    required
                    value={accountForm.name}
                    onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-navy mb-1">Nomor WhatsApp</label>
                  <input
                    type="tel"
                    value={accountForm.whatsapp}
                    onChange={(e) => setAccountForm({ ...accountForm, whatsapp: e.target.value })}
                    placeholder="08123456789"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-navy mb-1">Email Login *</label>
                <input
                  type="email"
                  required
                  value={accountForm.email}
                  onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                  placeholder="budi@smarttech.id"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-navy mb-1">
                    Kode Referral Unik
                  </label>
                  <input
                    type="text"
                    value={accountForm.referralCode}
                    onChange={(e) =>
                      setAccountForm({
                        ...accountForm,
                        referralCode: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                      })
                    }
                    placeholder="Otomatis jika dikosongkan (mis. BUDI10)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono uppercase text-navy"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-navy mb-1">Status Akun</label>
                  <select
                    value={accountForm.status}
                    onChange={(e) =>
                      setAccountForm({
                        ...accountForm,
                        status: e.target.value as MarketingAccountStatus,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy bg-white"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-navy mb-1">
                  {editingAccount ? 'Reset Password (Opsional)' : 'Password Login *'}
                </label>
                <input
                  type="password"
                  required={!editingAccount}
                  minLength={6}
                  value={accountForm.password}
                  onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                  placeholder={
                    editingAccount
                      ? 'Biarkan kosong jika tidak mengganti password'
                      : 'Minimal 6 karakter'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                />
              </div>

              <div>
                <label className="block font-semibold text-navy mb-1">Catatan Internal</label>
                <input
                  type="text"
                  value={accountForm.notes}
                  onChange={(e) => setAccountForm({ ...accountForm, notes: e.target.value })}
                  placeholder="Area cakupan atau catatan performa..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAccount}
                  className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] disabled:opacity-60 text-white font-semibold cursor-pointer"
                >
                  {savingAccount ? 'Menyimpan...' : 'Simpan Akun Marketing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Commission Modal */}
      {cancelTargetComm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171E24]/60"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCancelCommissionSubmit}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 text-xs"
          >
            <h3 className="font-heading font-bold text-base text-navy">
              Batalkan Komisi {cancelTargetComm.id}
            </h3>
            <p className="text-slate-600">
              Komisi sebesar <strong>{formatIdr(cancelTargetComm.commissionAmount)}</strong> untuk{' '}
              <strong>{cancelTargetComm.marketingName || cancelTargetComm.referralCode}</strong> akan ditandai <strong>Cancelled</strong>.
            </p>
            <div>
              <label className="block font-semibold text-navy mb-1">Alasan Pembatalan</label>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Misal: Transaksi dibatalkan / koreksi pembayaran"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelTargetComm(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={processingCommId === cancelTargetComm.id}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                Konfirmasi Pembatalan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
