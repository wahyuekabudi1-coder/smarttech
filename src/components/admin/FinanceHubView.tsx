import React, { useEffect, useState } from 'react';
import { AlertTriangle, CreditCard } from 'lucide-react';
import type { CommandOverviewData, Invoice } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';
import {
  dedupeAdminRequest,
  getAdminCache,
  invalidateAdminCache,
  setAdminCache,
} from '../../lib/adminDataCache';
import { useLanguage } from '../../i18n';

// Finance sections: Revenue Diterima | Outstanding Payments | All Invoices | Payments & Riwayat
type FinanceTab = 'outstanding' | 'all' | 'payments' | 'orders';

interface FinanceHubViewProps {
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const FinanceHubView: React.FC<FinanceHubViewProps> = ({
  onNavigate,
  onToast,
}) => {
  const { bi, translateStatus, formatCurrency, formatDate } = useLanguage();
  const FINANCE_CACHE_KEY = 'finance:hub';
  const initialFinanceCache = getAdminCache<{
    invoices: Invoice[];
    orders: any[];
    overdueInvoices: Invoice[];
    commandSummary: CommandOverviewData['finance'] | null;
    totalContractValue: number;
  }>(FINANCE_CACHE_KEY);

  const [activeTab, setActiveTab] = useState<FinanceTab>('outstanding');
  const [invoices, setInvoices] = useState<Invoice[]>(initialFinanceCache?.value.invoices || []);
  const [orders, setOrders] = useState<any[]>(initialFinanceCache?.value.orders || []);
  const [overdueInvoices, setOverdueInvoices] = useState<Invoice[]>(
    initialFinanceCache?.value.overdueInvoices || []
  );
  const [commandSummary, setCommandSummary] = useState<CommandOverviewData['finance'] | null>(
    initialFinanceCache?.value.commandSummary || null
  );
  const [totalContractValue, setTotalContractValue] = useState<number>(
    initialFinanceCache?.value.totalContractValue || 0
  );
  const [loading, setLoading] = useState(!initialFinanceCache);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchFinanceData = async (opts?: { force?: boolean }) => {
    const cached = getAdminCache<{
      invoices: Invoice[];
      orders: any[];
      overdueInvoices: Invoice[];
      commandSummary: CommandOverviewData['finance'] | null;
      totalContractValue: number;
    }>(FINANCE_CACHE_KEY);
    if (cached && !opts?.force) {
      if (cached.isFresh) {
        setLoading(false);
        return;
      }
    } else if (!cached) {
      setLoading(true);
    }
    try {
      const payload = await dedupeAdminRequest(FINANCE_CACHE_KEY, async () => {
        const [invRes, repRes, cmdFinRes] = await Promise.all([
          adminFetch('/api/admin/invoices'),
          adminFetch('/api/admin/reports'),
          adminFetch('/api/command/finance'),
        ]);
        const [invJson, repJson, cmdFinJson] = await Promise.all([
          invRes.json().catch(() => null),
          repRes.json().catch(() => null),
          cmdFinRes.json().catch(() => null),
        ]);
        return { invJson, repJson, cmdFinJson };
      });
      const nextInvoices =
        payload.invJson?.success && Array.isArray(payload.invJson.data)
          ? payload.invJson.data
          : invoices;
      const nextContractVal =
        payload.repJson?.success && payload.repJson.data?.financial?.totalContractValue != null
          ? payload.repJson.data.financial.totalContractValue
          : totalContractValue;
      const nextSummary =
        payload.cmdFinJson?.success && payload.cmdFinJson?.data
          ? payload.cmdFinJson.data.summary || null
          : commandSummary;
      const nextOrders =
        payload.cmdFinJson?.success && Array.isArray(payload.cmdFinJson.data?.orders)
          ? payload.cmdFinJson.data.orders
          : orders;
      const nextOverdue =
        payload.cmdFinJson?.success && Array.isArray(payload.cmdFinJson.data?.overdueInvoices)
          ? payload.cmdFinJson.data.overdueInvoices
          : overdueInvoices;

      setInvoices(nextInvoices);
      setTotalContractValue(nextContractVal);
      setCommandSummary(nextSummary);
      setOrders(nextOrders);
      setOverdueInvoices(nextOverdue);
      setAdminCache(
        FINANCE_CACHE_KEY,
        {
          invoices: nextInvoices,
          orders: nextOrders,
          overdueInvoices: nextOverdue,
          commandSummary: nextSummary,
          totalContractValue: nextContractVal,
        },
        20_000
      );
    } catch {
      if (!cached) {
        onToast(
          bi('Terjadi Kesalahan', 'Error'),
          bi('Gagal memuat data keuangan.', 'Failed to load financial data.'),
          'error'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinanceData();
  }, []);

  const handleMarkPaid = async (inv: Invoice) => {
    setProcessingId(inv.id);
    try {
      const res = await adminFetch(`/api/admin/invoices/${inv.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Lunas',
          paymentDate: new Date().toISOString(),
          paymentMethod: 'Transfer Bank Manual / Verifikasi Internal',
        }),
      });
      const json = await res.json();
      if (json.success) {
        onToast(
          bi('Pembayaran Terverifikasi', 'Payment Verified'),
          bi(`Tagihan ${inv.id} berhasil ditandai lunas.`, `Invoice ${inv.id} has been marked as paid.`),
          'success'
        );
        invalidateAdminCache('finance:hub');
        invalidateAdminCache('dashboard:summary');
        await fetchFinanceData({ force: true });
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json.error || bi('Tidak dapat memperbarui tagihan.', 'Unable to update invoice.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Terjadi Kesalahan', 'Error'),
        bi('Gagal menghubungi server.', 'Failed to connect to the server.'),
        'error'
      );
    } finally {
      setProcessingId(null);
    }
  };

  const outstandingList = invoices.filter(
    (inv) =>
      inv.status === 'Menunggu Pembayaran' ||
      inv.status === 'Terlambat' ||
      (inv.status as string) === 'Jatuh Tempo'
  );
  const paidList = invoices.filter((inv) => inv.status === 'Lunas');

  const collectedRevenue = commandSummary?.combinedCollectedRevenue ?? paidList.reduce((sum, inv) => sum + (inv.amount || 0), 0);
  const outstandingAmount = outstandingList.reduce((sum, inv) => sum + (inv.amount || 0), 0);

  const displayedList =
    activeTab === 'outstanding'
      ? outstandingList
      : activeTab === 'payments'
      ? paidList
      : invoices;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Keuangan', 'Finance')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Pantau tagihan, verifikasi pembayaran, dan riwayat transaksi.',
              'Track invoices, verify payments, and view transaction history.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/admin/invoices/new')}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            add
          </span>
          <span>{bi('Terbitkan Tagihan', 'Issue Invoice')}</span>
        </button>
      </div>

      {/* Overdue Alert Banner */}
      {overdueInvoices.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-red-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              <strong>
                {bi(`${overdueInvoices.length} Tagihan Jatuh Tempo`, `${overdueInvoices.length} Overdue Invoices`)}
              </strong>{' '}
              {bi('senilai', 'totaling')}{' '}
              <strong>{formatCurrency(commandSummary?.overdueInvoicesAmount || 0)}</strong>{' '}
              {bi('membutuhkan tindak lanjut segera.', 'require immediate follow-up.')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('outstanding')}
            className="text-xs font-bold text-red-700 hover:underline cursor-pointer self-start sm:self-auto"
          >
            {bi('Tampilkan Tagihan', 'View Overdue Invoices')} &rarr;
          </button>
        </div>
      )}

      {/* Revenue Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">
            {bi('Pendapatan Diterima', 'Collected Revenue')}
          </span>
          <span className="type-metric-sm font-heading font-extrabold tabular-nums text-emerald-700 mt-1.5 block truncate">
            {formatCurrency(collectedRevenue)}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {bi(
              `${paidList.length} tagihan lunas · ${orders.filter((o) => o.status === 'PAID').length} ArtoPay`,
              `${paidList.length} paid invoices · ${orders.filter((o) => o.status === 'PAID').length} ArtoPay`
            )}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">
            {bi('Tagihan Belum Lunas', 'Outstanding Payments')}
          </span>
          <span
            className={`type-metric-sm font-heading font-extrabold tabular-nums mt-1.5 block truncate ${
              outstandingAmount > 0 ? 'text-red-600' : 'text-[#171E24]'
            }`}
          >
            {formatCurrency(outstandingAmount)}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {bi(
              `${outstandingList.length} tagihan (${overdueInvoices.length} jatuh tempo)`,
              `${outstandingList.length} invoices (${overdueInvoices.length} overdue)`
            )}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">
            {bi('Nilai Kontrak Aktif', 'Active Contract Value')}
          </span>
          <span className="type-metric-sm font-heading font-extrabold tabular-nums text-[#171E24] mt-1.5 block truncate">
            {formatCurrency(totalContractValue || collectedRevenue + outstandingAmount)}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {bi('Akumulasi proyek berjalan', 'Accumulated across active projects')}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">
            {bi('Total Transaksi', 'Total Transactions')}
          </span>
          <span className="type-metric-sm font-heading font-extrabold tabular-nums text-[#2F70F2] mt-1.5 block">
            {invoices.length + orders.length}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {bi(
              `${invoices.length} tagihan · ${orders.length} pesanan ArtoPay`,
              `${invoices.length} invoices · ${orders.length} ArtoPay orders`
            )}
          </span>
        </div>
      </div>

      {/* Focused Tabs */}
      <div
        role="tablist"
        aria-label={bi('Filter Keuangan', 'Finance Filter')}
        className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto max-w-full"
      >
        {(
          [
            ['outstanding', bi(`Belum Lunas (${outstandingList.length})`, `Unpaid (${outstandingList.length})`)],
            ['all', bi(`Semua Tagihan (${invoices.length})`, `All Invoices (${invoices.length})`)],
            ['payments', bi(`Sudah Lunas (${paidList.length})`, `Paid (${paidList.length})`)],
            ['orders', bi(`Pembayaran Online (${orders.length})`, `Online Payments (${orders.length})`)],
          ] as Array<[FinanceTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setActiveTab(key)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === key
                ? 'bg-[#2F70F2] text-white'
                : 'text-slate-600 hover:text-[#171E24] hover:bg-[#F0F7FF]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'orders' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {orders.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {bi('Belum ada transaksi ArtoPay yang tercatat.', 'No ArtoPay checkout transactions recorded yet.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F0F7FF]/60 text-[11px] text-slate-600">
                    <th className="py-3 px-4 font-semibold">{bi('ID Pesanan', 'Order ID')}</th>
                    <th className="py-3 px-4 font-semibold">{bi('Pelanggan', 'Customer')}</th>
                    <th className="py-3 px-4 font-semibold">{bi('Nominal', 'Amount')}</th>
                    <th className="py-3 px-4 font-semibold">{bi('Status', 'Status')}</th>
                    <th className="py-3 px-4 font-semibold">{bi('Waktu', 'Timestamp')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((ord) => (
                    <tr key={ord.orderId}>
                      <td className="py-3 px-4 font-mono font-bold text-[#171E24]">
                        <span className="inline-flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#2F70F2]" />
                          {ord.orderId}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#171E24]">{ord.customerName}</p>
                        <p className="text-slate-500">{ord.customerEmail}</p>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold tabular-nums">
                        {formatCurrency(ord.grossAmount || ord.baseAmount || 0)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            ord.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'PENDING' || ord.status === 'WAITING_VERIFICATION'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {translateStatus(ord.status)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {ord.createdAt
                          ? formatDate(ord.createdAt, {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {bi('Memuat data keuangan...', 'Loading financial data...')}
            </div>
          ) : displayedList.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#171E24]">
                {activeTab === 'outstanding'
                  ? bi('Tidak ada tagihan yang menunggu pembayaran.', 'No invoices awaiting payment.')
                  : activeTab === 'payments'
                  ? bi('Belum ada riwayat pembayaran lunas.', 'No paid payment history yet.')
                  : bi('Belum ada tagihan yang dibuat.', 'No invoices created yet.')}
              </p>
              {activeTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                >
                  {bi('Lihat seluruh tagihan', 'View all invoices')}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="md:hidden divide-y divide-slate-100">
                {displayedList.map((inv) => {
                  const isPaid = inv.status === 'Lunas';
                  return (
                    <div key={inv.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] text-[#2F70F2] font-bold">
                            {inv.invoiceNumber || inv.id}
                          </span>
                          <p className="font-semibold text-sm text-[#171E24] truncate">{inv.title}</p>
                          <p className="text-xs text-slate-500">{inv.clientName}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                            isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {translateStatus(inv.status)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#171E24]">
                          {formatCurrency(inv.amount || 0)}
                        </span>
                        <span className="text-slate-500">
                          {bi('Jatuh Tempo:', 'Due:')} {inv.dueDate || '-'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        {!isPaid && (
                          <button
                            type="button"
                            disabled={processingId === inv.id}
                            onClick={() => handleMarkPaid(inv)}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {bi('Tandai Lunas', 'Mark as Paid')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#171E24] cursor-pointer"
                        >
                          {bi('Detail', 'Details')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F0F7FF]/60 text-[11px] text-slate-600">
                      <th className="py-3 px-4 font-semibold">{bi('Tagihan', 'Invoice')}</th>
                      <th className="py-3 px-4 font-semibold">{bi('Klien', 'Client')}</th>
                      <th className="py-3 px-4 font-semibold">{bi('Tipe / Jatuh Tempo', 'Type / Due Date')}</th>
                      <th className="py-3 px-4 font-semibold">{bi('Nominal', 'Amount')}</th>
                      <th className="py-3 px-4 font-semibold">{bi('Status', 'Status')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{bi('Aksi', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedList.map((inv) => {
                      const isPaid = inv.status === 'Lunas';
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-[#2F70F2] block">
                              {inv.invoiceNumber || inv.id}
                            </span>
                            <span className="font-semibold text-[#171E24]">{inv.title}</span>
                          </td>
                          <td className="py-3 px-4 text-[#171E24]">{inv.clientName}</td>
                          <td className="py-3 px-4 text-slate-600">
                            <span>{inv.type}</span>
                            <span className="block text-[11px] text-slate-400">
                              {bi('Jatuh Tempo:', 'Due:')} {inv.dueDate || '-'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#171E24]">
                            {formatCurrency(inv.amount || 0)}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {translateStatus(inv.status)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {!isPaid && (
                                <button
                                  type="button"
                                  disabled={processingId === inv.id}
                                  onClick={() => handleMarkPaid(inv)}
                                  className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  {bi('Tandai Lunas', 'Mark as Paid')}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-[11px] font-semibold cursor-pointer"
                              >
                                {bi('Detail', 'Details')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
