import React, { useEffect, useState } from 'react';
import type { Invoice } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';

type FinanceTab = 'outstanding' | 'all' | 'payments';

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
  const [totalContractValue, setTotalContractValue] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchFinanceData = async () => {
    setLoading(true);
    try {
      const [invRes, repRes] = await Promise.all([
        adminFetch('/api/admin/invoices'),
        adminFetch('/api/admin/reports'),
      ]);
      const [invJson, repJson] = await Promise.all([invRes.json(), repRes.json()]);
      if (invJson.success && Array.isArray(invJson.data)) {
        setInvoices(invJson.data);
      }
      if (repJson.success && repJson.data?.financial?.totalContractValue != null) {
        setTotalContractValue(repJson.data.financial.totalContractValue);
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

  const collectedRevenue = paidList.reduce((sum, inv) => sum + (inv.amount || 0), 0);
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
            Pantau tagihan yang harus segera ditindaklanjuti, verifikasi pembayaran termin, dan ringkasan pendapatan.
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

      {/* Revenue Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs font-medium text-slate-500 block">Revenue Diterima</span>
          <span className="type-metric-sm font-heading font-extrabold tabular-nums text-emerald-700 mt-1.5 block truncate">
            Rp {collectedRevenue.toLocaleString('id-ID')}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {paidList.length} pembayaran lunas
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
            {outstandingList.length} tagihan perlu ditindaklanjuti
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
            {invoices.length}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Seluruh invoice tercatat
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

      {/* Invoice List: Mobile Cards + Desktop Table */}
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
                        <span className="font-mono text-[11px] font-bold text-[#2F70F2] block">
                          {inv.id}
                        </span>
                        <p className="font-semibold text-sm text-[#171E24] truncate">
                          {inv.title}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {inv.clientName} · {inv.type}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          isPaid ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="font-mono tabular-nums font-bold text-sm text-[#171E24]">
                        Rp {(inv.amount || 0).toLocaleString('id-ID')}
                      </span>
                      <span className="text-slate-500 font-mono tabular-nums">
                        Tempo: {inv.dueDate || '-'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {!isPaid && (
                        <button
                          type="button"
                          disabled={processingId === inv.id}
                          onClick={() => handleMarkPaid(inv)}
                          className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                        >
                          {processingId === inv.id ? 'Memproses...' : 'Tandai Lunas'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                        className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-[#F0F7FF] text-[#171E24] text-xs font-semibold cursor-pointer"
                      >
                        View Invoice
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Klien &amp; Termin</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3">Jatuh Tempo / Tanggal Bayar</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedList.map((inv) => {
                    const isPaid = inv.status === 'Lunas';
                    return (
                      <tr key={inv.id} className="hover:bg-[#F0F7FF]/50 transition-colors">
                        <td className="px-4 py-3.5 font-mono font-bold text-[#2F70F2] whitespace-nowrap">
                          {inv.id}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-semibold text-sm text-[#171E24] block">
                            {inv.title}
                          </span>
                          <span className="text-xs text-slate-500">
                            {inv.clientName} · {inv.type}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold text-[#171E24] whitespace-nowrap">
                          Rp {(inv.amount || 0).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {isPaid && (inv.paidAt || inv.paymentDate)
                            ? new Date(inv.paidAt || inv.paymentDate || '').toLocaleDateString('id-ID')
                            : inv.dueDate || '-'}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`font-semibold text-xs ${
                              isPaid
                                ? 'text-emerald-700'
                                : inv.status === 'Terlambat'
                                ? 'text-red-600'
                                : 'text-amber-700'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                          {!isPaid && (
                            <button
                              type="button"
                              disabled={processingId === inv.id}
                              onClick={() => handleMarkPaid(inv)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                            >
                              {processingId === inv.id ? '...' : 'Tandai Lunas'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-[#171E24] hover:text-[#2F70F2] text-xs font-semibold cursor-pointer"
                          >
                            View Invoice
                          </button>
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
    </div>
  );
};
