import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { formatIDR } from '../DemoPrimitives';
import type { DemoTransaction } from '../../transactions/transactionTypes';
import { StatusBadge } from './PaymentSimulator';
import { getIndustryBrand } from '../../../../data/industryBrandConfig';
import { DemoBrandMark } from '../DemoBrandMark';

interface TransactionHistoryProps {
  demoSlug?: string;
  businessName: string;
  categoryTitle: string;
  transactions: DemoTransaction[];
  onViewInvoice: (tx: DemoTransaction) => void;
  onResumeTransaction: (tx: DemoTransaction) => void;
  onClearHistory: () => void;
  onBackToDemo: () => void;
}

export const TransactionHistory: React.FC<TransactionHistoryProps> = ({
  demoSlug,
  businessName,
  categoryTitle,
  transactions,
  onViewInvoice,
  onResumeTransaction,
  onClearHistory,
  onBackToDemo,
}) => {
  const resolvedSlug = demoSlug || transactions[0]?.demoSlug || 'toko-baju';
  const brand = getIndustryBrand(resolvedSlug);

  return (
    <div className="max-w-5xl mx-auto space-y-6" style={{ fontFamily: brand.typography.bodyFont }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <DemoBrandMark
            slug={resolvedSlug}
            businessName={businessName}
            subtitle={`Riwayat Transaksi Lokal Terisolasi · ${categoryTitle}`}
            size="md"
            tone="on-light"
          />
          <h2
            className="text-2xl font-extrabold text-slate-900"
            style={{ fontFamily: brand.typography.headingFont }}
          >
            Riwayat Simulasi Transaksi ({transactions.length})
          </h2>
          <p className="text-xs text-slate-600">
            Hanya menampilkan simulasi lokal untuk demo <strong>{businessName}</strong> ({categoryTitle}). Data terpisah dari demo lain maupun database operasional Smart Tech.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {transactions.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="px-3.5 py-2 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
              style={{ borderRadius: brand.shape.buttonRadius }}
            >
              Bersihkan Riwayat Demo Ini
            </button>
          )}
          <button
            type="button"
            onClick={onBackToDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
            style={{
              borderRadius: brand.shape.buttonRadius,
              backgroundColor: brand.palette.primary,
              color: brand.palette.primaryInk,
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Kembali ke {businessName}</span>
          </button>
        </div>
      </div>

      {transactions.length === 0 ? (
        <div
          className="bg-white border border-slate-200 p-12 text-center space-y-4"
          style={{ borderRadius: brand.shape.cardRadius }}
        >
          <span className="material-symbols-outlined text-5xl text-slate-300">receipt_long</span>
          <div>
            <h3
              className="text-base font-bold text-slate-900"
              style={{ fontFamily: brand.typography.headingFont }}
            >
              Belum Ada Transaksi Simulasi di {businessName}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              Pilih produk, layanan, kamar, atau jadwal di halaman demo lalu selesaikan simulasi pembayaran untuk melihat bukti transaksi dan invoice di sini.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToDemo}
            className="px-5 py-2.5 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
            style={{
              borderRadius: brand.shape.buttonRadius,
              backgroundColor: brand.palette.primary,
              color: brand.palette.primaryInk,
            }}
          >
            Mulai Transaksi Simulasi
          </button>
        </div>
      ) : (
        <div
          className="bg-white border border-slate-200 shadow-sm overflow-hidden"
          style={{ borderRadius: brand.shape.cardRadius }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[720px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3.5 px-4 font-bold">No. Transaksi</th>
                  <th className="py-3.5 px-4 font-bold">Tanggal</th>
                  <th className="py-3.5 px-4 font-bold">Produk / Layanan</th>
                  <th className="py-3.5 px-4 font-bold">Metode</th>
                  <th className="py-3.5 px-4 font-bold text-right">Total</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {tx.id}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {new Date(tx.createdAt).toLocaleString('id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 max-w-[220px] truncate">
                        {tx.title}
                      </div>
                      <div className="text-[11px] text-slate-500">{tx.customer.fullName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                      {tx.paymentMethodLabel}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                      {tx.instruction.isPayOnLocation
                        ? formatIDR(tx.pricing.grossTotal)
                        : formatIDR(tx.pricing.payableNow)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge
                        status={tx.status}
                        isPayOnLocation={tx.instruction.isPayOnLocation}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {tx.status === 'paid' ? (
                        <button
                          type="button"
                          onClick={() => onViewInvoice(tx)}
                          className="px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-90"
                          style={{
                            borderRadius: brand.shape.buttonRadius,
                            backgroundColor: brand.palette.primary,
                            color: brand.palette.primaryInk,
                          }}
                        >
                          Lihat Invoice
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onResumeTransaction(tx)}
                          className="px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-90"
                          style={{
                            borderRadius: brand.shape.buttonRadius,
                            backgroundColor: brand.palette.accent,
                            color: brand.palette.accentInk,
                          }}
                        >
                          Lanjutkan / Coba Lagi
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 bg-amber-50/70 border-t border-amber-100 text-[11px] font-mono text-amber-900 text-center">
            DEMO TRANSACTION – NO REAL PAYMENT · Data tersimpan di browser lokal per namespace demo.
          </div>
        </div>
      )}
    </div>
  );
};
