import React, { useEffect, useState } from 'react';
import { AlertTriangle, CreditCard } from 'lucide-react';
import type { CommandOverviewData, Invoice } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';

type FinanceTab = 'outstanding' | 'all' | 'payments' | 'orders';

interface FinanceHubViewProps {
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const FinanceHubView: React.FC<FinanceHubViewProps> = ({
  onNavigate,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<FinanceTab>('outstanding');
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [overdueInvoices, setOverdueInvoices] = useState<Invoice[]>([]);
  const [commandSummary, setCommandSummary] = useState<CommandOverviewData['finance'] | null>(null);
  const [totalContractValue, setTotalContractValue] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchFinanceData = async () => {
    setLoading(true);
    try {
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
      if (invJson?.success && Array.isArray(invJson.data)) {
        setInvoices(invJson.data);
      }
      if (repJson?.success && repJson.data?.financial?.totalContractValue != null) {
        setTotalContractValue(repJson.data.financial.totalContractValue);
      }
      if (cmdFinJson?.success && cmdFinJson?.data) {
        setCommandSummary(cmdFinJson.data.summary || null);
        setOrders(Array.isArray(cmdFinJson.data.orders) ? cmdFinJson.data.orders : []);
        setOverdueInvoices(Array.isArray(cmdFinJson.data.overdueInvoices) ? cmdFinJson.data.overdueInvoices : []);
      }
    } catch {
      onToast('Error', 'Gagal memuat data keuangan.', 'error');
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
        onToast('Pembayaran Terverifikasi', `Invoice ${inv.id} berhasil ditandai lunas.`, 'success');
        await fetchFinanceData();
      } else {
        onToast('Gagal', json.error || 'Tidak dapat memperbarui invoice.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server.', 'error');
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
            Finance
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Global Finance Monitor: pantau invoice jatuh tempo, verifikasi pembayaran termin, dan transaksi ArtoPay.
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
          <span>Terbitkan Invoice</span>
        </button>
      </div>

      {/* Overdue Alert Banner */}
      {overdueInvoices.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-red-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              <strong>{overdueInvoices.length} Invoice Jatuh Tempo</strong> senilai{' '}
              <strong>Rp {(commandSummary?.overdueInvoicesAmount || 0).toLocaleString('id-ID')}</strong> membutuhkan tindak lanjut segera.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('outstanding')}
            className="text-xs font-bold text-red-700 hover:underline cursor-pointer self-start sm:self-auto"
          >
            Tampilkan Tagihan &rarr;
          </button>
        </div>
      )}

      {/* Revenue Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">Revenue Diterima</span>
          <span className="type-metric-sm font-heading font-extrabold tabular-nums text-emerald-700 mt-1.5 block truncate">
            Rp {collectedRevenue.toLocaleString('id-ID')}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {paidList.length} invoice lunas · {orders.filter((o) => o.status === 'PAID').length} ArtoPay
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">Outstanding Payments</span>
          <span
            className={`type-metric-sm font-heading font-extrabold tabular-nums mt-1.5 block truncate ${
              outstandingAmount > 0 ? 'text-red-600' : 'text-[#171E24]'
            }`}
          >
            Rp {outstandingAmount.toLocaleString('id-ID')}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {outstandingList.length} tagihan ({overdueInvoices.length} jatuh tempo)
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">Nilai Kontrak Aktif</span>
          <span className="type-metric-sm font-heading font-extrabold tabular-nums text-[#171E24] mt-1.5 block truncate">
            Rp {(totalContractValue || collectedRevenue + outstandingAmount).toLocaleString('id-ID')}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Akumulasi proyek berjalan
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">Total Transaksi</span>
          <span className="type-metric-sm font-heading font-extrabold tabular-nums text-[#2F70F2] mt-1.5 block">
            {invoices.length + orders.length}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {invoices.length} invoice · {orders.length} order ArtoPay
          </span>
        </div>
      </div>

      {/* Focused Tabs */}
      <div
        role="tablist"
        aria-label="Filter Keuangan"
        className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto max-w-full"
      >
        {(
          [
            ['outstanding', `Outstanding Payments (${outstandingList.length})`],
            ['all', `All Invoices (${invoices.length})`],
            ['payments', `Payments & Riwayat (${paidList.length})`],
            ['orders', `ArtoPay Gateway (${orders.length})`],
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
              Belum ada transaksi checkout ArtoPay tercatat.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F0F7FF]/60 text-[11px] text-slate-600">
                    <th className="py-3 px-4 font-semibold">Order ID</th>
                    <th className="py-3 px-4 font-semibold">Pelanggan</th>
                    <th className="py-3 px-4 font-semibold">Nominal</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Waktu</th>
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
                        Rp {(ord.grossAmount || ord.baseAmount || 0).toLocaleString('id-ID')}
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
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {ord.createdAt ? new Date(ord.createdAt).toLocaleString('id-ID') : '-'}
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
              Memuat data keuangan...
            </div>
          ) : displayedList.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#171E24]">
                {activeTab === 'outstanding'
                  ? 'Tidak ada tagihan yang menunggu pembayaran.'
                  : activeTab === 'payments'
                  ? 'Belum ada riwayat pembayaran lunas.'
                  : 'Belum ada invoice dibuat.'}
              </p>
              {activeTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                >
                  Lihat seluruh invoice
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
                          {inv.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#171E24]">
                          Rp {(inv.amount || 0).toLocaleString('id-ID')}
                        </span>
                        <span className="text-slate-500">Tempo: {inv.dueDate || '-'}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        {!isPaid && (
                          <button
                            type="button"
                            disabled={processingId === inv.id}
                            onClick={() => handleMarkPaid(inv)}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Tandai Lunas
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#171E24] cursor-pointer"
                        >
                          Detail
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
                      <th className="py-3 px-4 font-semibold">Invoice</th>
                      <th className="py-3 px-4 font-semibold">Klien</th>
                      <th className="py-3 px-4 font-semibold">Tipe / Tempo</th>
                      <th className="py-3 px-4 font-semibold">Nominal</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Aksi</th>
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
                            <span className="block text-[11px] text-slate-400">Tempo: {inv.dueDate || '-'}</span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#171E24]">
                            Rp {(inv.amount || 0).toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {inv.status}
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
                                  Tandai Lunas
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-[11px] font-semibold cursor-pointer"
                              >
                                Detail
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
