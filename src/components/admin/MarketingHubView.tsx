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
import { useLanguage } from '../../i18n';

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
  const { bi, formatDate, formatCurrency, translateStatus } = useLanguage();
  const [activeTab, setActiveTab] = useState<HubTab>('list');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminMarketingOverviewData | null>(null);

  const formatMoney = (amount: number) => formatCurrency(Math.round(Number(amount) || 0));

  const translateCommissionStatus = (status: CommissionStatus | string) => {
    switch (status) {
      case 'Pending':
        return bi('Menunggu', 'Pending');
      case 'Approved':
        return bi('Disetujui', 'Approved');
      case 'Paid':
        return bi('Dibayar', 'Paid');
      case 'Cancelled':
        return bi('Dibatalkan', 'Cancelled');
      case 'Refunded':
        return bi('Dikembalikan', 'Refunded');
      default:
        return translateStatus(status);
    }
  };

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
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal memuat modul Pemasaran & Referral.', 'Failed to load Marketing & Referral module.'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [onToast, payMarketingId, bi]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleCopyReferral = async (text: string, code: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedCode(code);
      onToast(bi('Tautan Referral Disalin', 'Referral Link Copied'), text);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      onToast(bi('Tautan Referral', 'Referral Link'), text, 'info');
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
        onToast(
          bi('Berhasil', 'Success'),
          json.message || bi('Akun pemasaran tersimpan.', 'Marketing account saved.')
        );
        setAccountModalOpen(false);
        await loadOverview();
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json?.error || bi('Tidak dapat menyimpan akun pemasaran.', 'Unable to save marketing account.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal menghubungi server.', 'Unable to reach the server.'),
        'error'
      );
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
          nextStatus === 'active'
            ? bi('Akun Diaktifkan', 'Account Activated')
            : bi('Akun Dinonaktifkan', 'Account Deactivated'),
          `${acc.name} (${acc.referralCode})`
        );
        await loadOverview();
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json?.error || bi('Tidak dapat mengubah status akun.', 'Unable to update account status.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Terjadi kendala saat mengubah status akun.', 'An error occurred while updating account status.'),
        'error'
      );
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
        onToast(
          bi('Komisi Disetujui', 'Commission Approved'),
          `${comm.id} (${formatMoney(comm.commissionAmount)})`
        );
        await loadOverview();
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json?.error || bi('Gagal menyetujui komisi.', 'Failed to approve commission.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal menyetujui komisi.', 'Failed to approve commission.'),
        'error'
      );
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
            reason:
              cancelReason.trim() ||
              bi('Dibatalkan oleh Administrator', 'Cancelled by Administrator'),
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast(bi('Komisi Dibatalkan', 'Commission Cancelled'), cancelTargetComm.id);
        setCancelTargetComm(null);
        setCancelReason('');
        await loadOverview();
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json?.error || bi('Tidak dapat membatalkan komisi.', 'Unable to cancel commission.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal menghubungi server.', 'Unable to reach the server.'),
        'error'
      );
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
        onToast(
          bi('Gagal Ekspor', 'Export Failed'),
          bi('Tidak dapat mengunduh laporan komisi CSV.', 'Unable to download commission CSV report.'),
          'error'
        );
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
      onToast(
        bi('Ekspor Berhasil', 'Export Successful'),
        bi('Laporan komisi pemasaran berhasil diunduh.', 'Marketing commission report downloaded successfully.')
      );
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal mengekspor CSV komisi.', 'Failed to export commission CSV.'),
        'error'
      );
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
        onToast(
          bi('Pembayaran Komisi Dicatat', 'Commission Payment Recorded'),
          json.message || bi('Status komisi diperbarui menjadi Dibayar.', 'Commission status updated to Paid.')
        );
        setSelectedCommIds([]);
        setPayRefNumber('');
        setPayNotes('');
        await loadOverview();
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json?.error || bi('Gagal mencatat pembayaran komisi.', 'Failed to record commission payment.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal menghubungi server.', 'Unable to reach the server.'),
        'error'
      );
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
        onToast(
          bi('Pengaturan Disimpan', 'Settings Saved'),
          json.message || bi('Aturan komisi referral diperbarui.', 'Referral commission rules updated.')
        );
        await loadOverview();
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json?.error || bi('Tidak dapat menyimpan pengaturan.', 'Unable to save settings.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal menghubungi server.', 'Unable to reach the server.'),
        'error'
      );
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
    { id: 'list', label: bi('Daftar Pemasaran', 'Marketing List') },
    { id: 'tracking', label: bi('Pelacakan Referral', 'Referral Tracking') },
    { id: 'performance', label: bi('Performa Pemasaran', 'Marketing Performance') },
    { id: 'commissions', label: bi('Manajemen Komisi', 'Commission Management') },
    { id: 'payments', label: bi('Pencairan Komisi', 'Commission Payment') },
    { id: 'settings', label: bi('Pengaturan Referral', 'Referral Settings') },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-navy flex items-center gap-2">
            <Share2 className="w-6 h-6 text-blue" aria-hidden="true" />
            <span>
              {bi(
                `Pemasaran & Referral (${settingsForm.defaultCommissionRate}%)`,
                `Marketing & Referral (${settingsForm.defaultCommissionRate}%)`
              )}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Kelola akun tim pemasaran, kode referral unik otomatis, atribusi 30 hari, komisi pembayaran bersih, dan pencairan komisi.',
              'Manage marketing accounts, unique referral codes, 30-day attribution windows, net-payment commissions, and payouts.'
            )}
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
            <span>
              {exportingCsv
                ? bi('Mengekspor...', 'Exporting...')
                : bi('Ekspor Komisi CSV', 'Export Commissions CSV')}
            </span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{bi('Tambah Akun Pemasaran', 'Add Marketing Account')}</span>
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
            {bi('Akun Pemasaran Aktif', 'Active Marketing Accounts')}
          </span>
          <span className="font-heading font-bold text-2xl text-navy tabular-nums">
            {summaryMetrics.activeAccounts}
          </span>
          <span className="text-[11px] text-slate-500 block">
            {bi(`Dari ${accounts.length} total akun`, `Out of ${accounts.length} total accounts`)}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
            {bi('Prospek Referral Terlacak', 'Tracked Referral Leads')}
          </span>
          <span className="font-heading font-bold text-2xl text-blue tabular-nums">
            {summaryMetrics.totalReferredLeads}
          </span>
          <span className="text-[11px] text-slate-500 block">
            {bi('Atribusi 30 hari aktif', 'Active 30-day attribution')}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-amber-700 block mb-1">
            {bi('Komisi Menunggu & Disetujui', 'Pending & Approved Commissions')}
          </span>
          <span className="font-heading font-bold text-xl sm:text-2xl text-amber-700 tabular-nums">
            {formatMoney(summaryMetrics.pendingPlusApproved)}
          </span>
          <span className="text-[11px] text-slate-500 block">
            {bi('Belum dicairkan', 'Awaiting payout')}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs">
          <span className="font-mono text-[10px] uppercase text-emerald-700 block mb-1">
            {bi('Total Komisi Dibayarkan', 'Total Commissions Paid')}
          </span>
          <span className="font-heading font-bold text-xl sm:text-2xl text-emerald-700 tabular-nums">
            {formatMoney(summaryMetrics.paidTotal)}
          </span>
          <span className="text-[11px] text-slate-500 block">
            {bi('Sudah berstatus Dibayar', 'Marked as Paid')}
          </span>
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
          {bi('Memuat data Pemasaran & Referral...', 'Loading Marketing & Referral data...')}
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
                placeholder={bi(
                  'Cari nama pemasaran, email, atau kode referral...',
                  'Search marketer name, email, or referral code...'
                )}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <select
              value={accountStatusFilter}
              onChange={(e) => setAccountStatusFilter(e.target.value as any)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy bg-white"
            >
              <option value="all">{bi('Semua Status', 'All Statuses')}</option>
              <option value="active">{bi('Aktif', 'Active')}</option>
              <option value="inactive">{bi('Nonaktif', 'Inactive')}</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredAccounts.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {bi(
                  'Belum ada akun pemasaran terdaftar. Klik "Tambah Akun Pemasaran" untuk membuat akun pertama.',
                  'No marketing accounts registered yet. Click "Add Marketing Account" to create the first one.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-ice border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">{bi('Pemasaran', 'Marketer')}</th>
                      <th className="p-3.5">{bi('Kontak', 'Contact')}</th>
                      <th className="p-3.5">{bi('Kode & Tautan Referral', 'Code & Referral Link')}</th>
                      <th className="p-3.5 text-center">{bi('Prospek / Klien', 'Leads / Clients')}</th>
                      <th className="p-3.5 text-right">{bi('Total Komisi', 'Total Commission')}</th>
                      <th className="p-3.5">{bi('Status', 'Status')}</th>
                      <th className="p-3.5 text-right">{bi('Aksi', 'Actions')}</th>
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
                                title={bi('Salin tautan referral', 'Copy referral link')}
                              >
                                {copiedCode === acc.referralCode ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{bi('Salin Tautan', 'Copy Link')}</span>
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
                            {formatMoney(p?.totalCommission || 0)}
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold border ${
                                acc.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {acc.status === 'active' ? bi('Aktif', 'Active') : bi('Nonaktif', 'Inactive')}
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
                                <span>{bi('Ubah', 'Edit')}</span>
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
                                    <span>{bi('Nonaktifkan', 'Deactivate')}</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>{bi('Aktifkan', 'Activate')}</span>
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
              {bi(
                `Filter Atribusi Pemasaran (${filteredReferredLeads.length} prospek terlacak)`,
                `Filter Marketing Attribution (${filteredReferredLeads.length} tracked leads)`
              )}
            </span>
            <select
              value={trackingMarketingId}
              onChange={(e) => setTrackingMarketingId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy bg-white"
            >
              <option value="all">{bi('Semua Pemasaran', 'All Marketers')}</option>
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
                {bi('Prospek & Demo dari Referral Pemasaran', 'Leads & Demos from Marketing Referrals')}
              </h3>
            </div>
            {filteredReferredLeads.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi(
                  'Belum ada prospek masuk yang terhubung dengan kode referral.',
                  'No incoming leads are linked to a referral code yet.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">{bi('Tanggal', 'Date')}</th>
                      <th className="p-3.5">{bi('Calon Klien', 'Prospect')}</th>
                      <th className="p-3.5">{bi('Layanan & Sumber', 'Service & Source')}</th>
                      <th className="p-3.5">{bi('Pemasaran & Kode', 'Marketer & Code')}</th>
                      <th className="p-3.5">{bi('Atribusi', 'Attribution')}</th>
                      <th className="p-3.5">{bi('Status CRM', 'CRM Status')}</th>
                      <th className="p-3.5 text-right">{bi('Aksi', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReferredLeads.map((l) => (
                      <tr key={l.id} className="hover:bg-ice/50">
                        <td className="p-3.5 font-mono text-slate-600 whitespace-nowrap">
                          {formatDate(l.createdAt)}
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
                            {translateStatus(l.status)}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/admin/leads/${l.id}`)}
                            className="px-2.5 py-1 rounded-lg bg-ice hover:bg-blue hover:text-white border border-slate-200 text-xs font-semibold text-navy cursor-pointer"
                          >
                            {bi('Buka Prospek', 'Open Lead')}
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
                {bi(
                  `Log Klik & Aktivitas Referral Terbaru (${filteredReferrals.length})`,
                  `Recent Referral Clicks & Events (${filteredReferrals.length})`
                )}
              </h3>
            </div>
            {filteredReferrals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi(
                  'Belum ada aktivitas klik atau registrasi referral.',
                  'No referral clicks or registrations recorded yet.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3">{bi('Waktu', 'Timestamp')}</th>
                      <th className="p-3">{bi('Aktivitas', 'Event')}</th>
                      <th className="p-3">{bi('Kode', 'Code')}</th>
                      <th className="p-3">{bi('Halaman Asal', 'Source Page')}</th>
                      <th className="p-3">{bi('Demo / Prospek', 'Demo / Lead')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReferrals.slice(0, 60).map((ev) => (
                      <tr key={ev.id}>
                        <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                          {formatDate(ev.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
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
              {bi('Ringkasan Performa Setiap Akun Pemasaran', 'Performance Summary by Marketing Account')}
            </h3>
          </div>
          {performance.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi('Belum ada data performa.', 'No performance data available.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                  <tr>
                    <th className="p-3.5">{bi('Pemasaran', 'Marketer')}</th>
                    <th className="p-3.5 text-right">{bi('Klik', 'Clicks')}</th>
                    <th className="p-3.5 text-right">{bi('Prospek', 'Leads')}</th>
                    <th className="p-3.5 text-right">{bi('Demo', 'Demos')}</th>
                    <th className="p-3.5 text-right">{bi('Klien', 'Clients')}</th>
                    <th className="p-3.5 text-right">{bi('Nilai Transaksi', 'Transaction Value')}</th>
                    <th className="p-3.5 text-right">{bi('Menunggu', 'Pending')}</th>
                    <th className="p-3.5 text-right">{bi('Disetujui', 'Approved')}</th>
                    <th className="p-3.5 text-right">{bi('Dibayar', 'Paid')}</th>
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
                        {formatMoney(p.totalTransactionValue)}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums text-amber-700">
                        {formatMoney(p.pendingCommission)}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums text-blue">
                        {formatMoney(p.approvedCommission)}
                      </td>
                      <td className="p-3.5 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {formatMoney(p.paidCommission)}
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
                placeholder={bi(
                  'Cari klien, pemasaran, kode referral, atau referensi...',
                  'Search client, marketer, referral code, or reference...'
                )}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <select
              value={commMarketingId}
              onChange={(e) => setCommMarketingId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy bg-white"
            >
              <option value="all">{bi('Semua Pemasaran', 'All Marketers')}</option>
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
              <option value="all">{bi('Semua Status', 'All Statuses')}</option>
              <option value="Pending">{bi('Menunggu', 'Pending')}</option>
              <option value="Approved">{bi('Disetujui', 'Approved')}</option>
              <option value="Paid">{bi('Dibayar', 'Paid')}</option>
              <option value="Cancelled">{bi('Dibatalkan', 'Cancelled')}</option>
              <option value="Refunded">{bi('Dikembalikan', 'Refunded')}</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredCommissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {bi(
                  'Belum ada catatan komisi yang sesuai. Komisi otomatis terbentuk saat pembayaran klien diterima.',
                  'No matching commission records yet. Commissions are generated automatically when client payments are received.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-ice border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">{bi('Komisi & Tanggal', 'Commission & Date')}</th>
                      <th className="p-3.5">{bi('Pemasaran', 'Marketer')}</th>
                      <th className="p-3.5">{bi('Klien & Invoice/Pesanan', 'Client & Invoice/Order')}</th>
                      <th className="p-3.5 text-right">{bi('Pembayaran Bersih', 'Net Payment')}</th>
                      <th className="p-3.5 text-right">{bi('Komisi', 'Commission')}</th>
                      <th className="p-3.5">{bi('Status', 'Status')}</th>
                      <th className="p-3.5 text-right">{bi('Aksi', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCommissions.map((c) => (
                      <tr key={c.id} className="hover:bg-ice/50">
                        <td className="p-3.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-blue block">{c.id}</span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {formatDate(c.createdAt)}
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
                              {bi('Alasan:', 'Reason:')} {c.cancelReason}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-right font-mono tabular-nums text-slate-700">
                          {formatMoney(c.netPaymentReceived)}
                        </td>
                        <td className="p-3.5 text-right font-mono tabular-nums font-bold text-navy">
                          {formatMoney(c.commissionAmount)}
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
                            {translateCommissionStatus(c.status)}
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
                                {bi('Setujui', 'Approve')}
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
                                {bi('Batalkan', 'Cancel')}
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
                {bi('Proses Pencairan Komisi Pemasaran', 'Process Marketing Commission Payout')}
              </h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Pilih Akun Pemasaran', 'Select Marketing Account')}
              </label>
              <select
                value={payMarketingId}
                onChange={(e) => {
                  setPayMarketingId(e.target.value);
                  setSelectedCommIds([]);
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-xs text-navy bg-white"
              >
                <option value="">{bi('-- Pilih Pemasaran --', '-- Select Marketer --')}</option>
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
                  {bi(
                    `Komisi Siap Dibayar (${payableCommissions.length})`,
                    `Payable Commissions (${payableCommissions.length})`
                  )}
                </label>
                {payableCommissions.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCommIds(payableCommissions.map((c) => c.id))
                    }
                    className="text-[11px] font-semibold text-blue hover:underline cursor-pointer"
                  >
                    {bi('Pilih Semua', 'Select All')}
                  </button>
                )}
              </div>
              {payableCommissions.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  {bi(
                    'Tidak ada komisi Menunggu/Disetujui untuk akun pemasaran ini.',
                    'No Pending or Approved commissions available for this marketer.'
                  )}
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
                              {c.id} · {translateCommissionStatus(c.status)}
                            </span>
                          </span>
                        </span>
                        <span className="font-mono font-bold text-navy shrink-0 tabular-nums">
                          {formatMoney(c.commissionAmount)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-900">
                {bi('Total Akan Dibayarkan:', 'Total Payout Amount:')}
              </span>
              <span className="font-heading font-extrabold text-lg text-emerald-700 tabular-nums">
                {formatMoney(selectedPayoutTotal)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-navy mb-1">
                  {bi('Tanggal Bayar', 'Payment Date')}
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-navy"
                />
              </div>
              <div>
                <label className="block font-semibold text-navy mb-1">
                  {bi('Metode Transfer', 'Payment Method')}
                </label>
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
                {bi('Nomor Referensi Transfer (Opsional)', 'Transfer Reference Number (Optional)')}
              </label>
              <input
                type="text"
                value={payRefNumber}
                onChange={(e) => setPayRefNumber(e.target.value)}
                placeholder={bi('Misal: TRF-BCA-20261215', 'e.g. TRF-BCA-20261215')}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono text-navy"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Catatan', 'Notes')}
              </label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder={bi('Pencairan komisi periode...', 'Commission payout for period...')}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy"
              />
            </div>

            <button
              type="submit"
              disabled={selectedCommIds.length === 0 || submittingPayment}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {submittingPayment
                ? bi('Memproses Pembayaran...', 'Processing Payment...')
                : bi(
                    `Catat Pembayaran Komisi (${selectedCommIds.length} Item)`,
                    `Record Commission Payout (${selectedCommIds.length} Items)`
                  )}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-ice/60">
              <h3 className="font-heading font-bold text-sm text-navy">
                {bi(
                  `Riwayat Pembayaran Komisi (${overview.payments.length})`,
                  `Commission Payout History (${overview.payments.length})`
                )}
              </h3>
            </div>
            {overview.payments.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {bi('Belum ada pembayaran komisi yang dicatat.', 'No commission payouts recorded yet.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="p-3.5">ID</th>
                      <th className="p-3.5">{bi('Pemasaran', 'Marketer')}</th>
                      <th className="p-3.5">{bi('Tanggal & Metode', 'Date & Method')}</th>
                      <th className="p-3.5 text-right">{bi('Nominal', 'Amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3.5 font-mono font-bold text-blue">{p.id}</td>
                        <td className="p-3.5">
                          <span className="font-semibold text-navy block">{p.marketingName}</span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {p.commissionIds.length} {bi('komisi', 'commissions')}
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
                          {formatMoney(p.amount)}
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
                {bi('Pengaturan Sistem Referral & Komisi', 'Referral & Commission System Settings')}
              </h3>
              <p className="text-xs text-slate-500">
                {bi(
                  'Konfigurasi persentase komisi standar (bawaan 10%) dan masa atribusi 30 hari.',
                  'Configure standard commission rate (default 10%) and 30-day attribution window.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Persentase Komisi Default (%)', 'Default Commission Rate (%)')}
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
                {bi(
                  `Komisi = ${settingsForm.defaultCommissionRate}% × Pembayaran Bersih Diterima`,
                  `Commission = ${settingsForm.defaultCommissionRate}% × Net Payment Received`
                )}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Masa Berlaku Atribusi Tautan (Hari)', 'Link Attribution Window (Days)')}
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
                {bi(
                  'Standar: 30 hari sejak calon klien membuka tautan referral',
                  'Standard: 30 days from the prospect opening a referral link'
                )}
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
              {bi(
                'Izinkan calon klien memasukkan kode referral pemasaran secara manual pada formulir publik',
                'Allow prospective clients to enter a marketing referral code manually on public forms'
              )}
            </span>
          </label>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {savingSettings
                ? bi('Menyimpan...', 'Saving...')
                : bi('Simpan Pengaturan Referral', 'Save Referral Settings')}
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
                  ? bi(
                      `Ubah Akun Pemasaran — ${editingAccount.name}`,
                      `Edit Marketing Account — ${editingAccount.name}`
                    )
                  : bi('Tambah Akun Pemasaran Baru', 'Add New Marketing Account')}
              </h3>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="text-xs font-semibold text-slate-500 hover:text-navy cursor-pointer"
              >
                {bi('Tutup', 'Close')}
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-navy mb-1">
                    {bi('Nama Pemasaran *', 'Marketer Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={accountForm.name}
                    onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                    placeholder={bi('Contoh: Budi Santoso', 'e.g. Budi Santoso')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-navy mb-1">
                    {bi('Nomor WhatsApp', 'WhatsApp Number')}
                  </label>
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
                <label className="block font-semibold text-navy mb-1">
                  {bi('Email Login *', 'Login Email *')}
                </label>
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
                    {bi('Kode Referral Unik', 'Unique Referral Code')}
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
                    placeholder={bi(
                      'Otomatis jika dikosongkan (mis. BUDI10)',
                      'Auto-generated if left blank (e.g. BUDI10)'
                    )}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono uppercase text-navy"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-navy mb-1">
                    {bi('Status Akun', 'Account Status')}
                  </label>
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
                    <option value="active">{bi('Aktif', 'Active')}</option>
                    <option value="inactive">{bi('Nonaktif', 'Inactive')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-navy mb-1">
                  {editingAccount
                    ? bi('Atur Ulang Kata Sandi (Opsional)', 'Reset Password (Optional)')
                    : bi('Kata Sandi Login *', 'Login Password *')}
                </label>
                <input
                  type="password"
                  required={!editingAccount}
                  minLength={6}
                  value={accountForm.password}
                  onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                  placeholder={
                    editingAccount
                      ? bi('Biarkan kosong jika tidak mengganti kata sandi', 'Leave blank to keep current password')
                      : bi('Minimal 6 karakter', 'Minimum 6 characters')
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                />
              </div>

              <div>
                <label className="block font-semibold text-navy mb-1">
                  {bi('Catatan Internal', 'Internal Notes')}
                </label>
                <input
                  type="text"
                  value={accountForm.notes}
                  onChange={(e) => setAccountForm({ ...accountForm, notes: e.target.value })}
                  placeholder={bi('Area cakupan atau catatan performa...', 'Coverage region or performance notes...')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                >
                  {bi('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingAccount}
                  className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] disabled:opacity-60 text-white font-semibold cursor-pointer"
                >
                  {savingAccount
                    ? bi('Menyimpan...', 'Saving...')
                    : bi('Simpan Akun Pemasaran', 'Save Marketing Account')}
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
              {bi('Batalkan Komisi', 'Cancel Commission')} {cancelTargetComm.id}
            </h3>
            <p className="text-slate-600">
              {bi('Komisi sebesar ', 'The commission of ')}
              <strong>{formatMoney(cancelTargetComm.commissionAmount)}</strong>{' '}
              {bi('untuk ', 'for ')}
              <strong>{cancelTargetComm.marketingName || cancelTargetComm.referralCode}</strong>{' '}
              {bi('akan ditandai sebagai ', 'will be marked as ')}
              <strong>{bi('Dibatalkan', 'Cancelled')}</strong>.
            </p>
            <div>
              <label className="block font-semibold text-navy mb-1">
                {bi('Alasan Pembatalan', 'Cancellation Reason')}
              </label>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={bi(
                  'Misal: Transaksi dibatalkan / koreksi pembayaran',
                  'e.g. Transaction cancelled / payment adjustment'
                )}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelTargetComm(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
              >
                {bi('Tutup', 'Close')}
              </button>
              <button
                type="submit"
                disabled={processingCommId === cancelTargetComm.id}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                {bi('Konfirmasi Pembatalan', 'Confirm Cancellation')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
