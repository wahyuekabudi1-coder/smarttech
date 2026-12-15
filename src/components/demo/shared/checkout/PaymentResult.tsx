import React from 'react';
import { ArrowRight } from 'lucide-react';
import { formatIDR } from '../DemoPrimitives';
import { generatePaymentSchedule } from '../../transactions/pricingEngine';
import type { DemoTransaction } from '../../transactions/transactionTypes';
import { StatusBadge } from './PaymentSimulator';
import { getPackageForDemoSlug } from '../../../../data/pricingPackages';
import { getIndustryBrand } from '../../../../data/industryBrandConfig';
import { DemoBrandMark } from '../DemoBrandMark';

interface PaymentResultProps {
  transaction: DemoTransaction;
  onViewInvoice: () => void;
  onOpenHistory: () => void;
  onBackToWebsite: () => void;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
}

export const PaymentResult: React.FC<PaymentResultProps> = ({
  transaction,
  onViewInvoice,
  onOpenHistory,
  onBackToWebsite,
  onConsult,
}) => {
  const brand = getIndustryBrand(transaction.demoSlug);
  const isPayOnLocation = Boolean(transaction.instruction.isPayOnLocation);
  const recommendedPackage = getPackageForDemoSlug(transaction.demoSlug);
  const schedule =
    transaction.postPaymentFeature === 'payment_schedule'
      ? generatePaymentSchedule(transaction.pricing.grossTotal, transaction.pricing.payableNow)
      : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6" style={{ fontFamily: brand.typography.bodyFont }}>
      <div
        className="bg-white border border-slate-200 shadow-sm overflow-hidden"
        style={{ borderRadius: brand.shape.cardRadius }}
      >
        {/* Brand-Matched Confirmation Header */}
        <div
          className="p-7 sm:p-9 text-center space-y-4"
          style={{
            backgroundColor: brand.palette.checkoutBannerBg,
            color: brand.palette.checkoutBannerInk,
          }}
        >
          <div className="flex justify-center">
            <DemoBrandMark
              slug={transaction.demoSlug}
              businessName={transaction.businessName}
              size="md"
              tone="on-dark"
            />
          </div>
          <div
            className="mx-auto w-14 h-14 rounded-full flex items-center justify-center border-2"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.16)',
              borderColor: '#34D399',
            }}
          >
            <span className="material-symbols-outlined text-3xl text-emerald-400">check_circle</span>
          </div>
          <div className="flex justify-center">
            <StatusBadge status={transaction.status} isPayOnLocation={isPayOnLocation} />
          </div>
          <h2
            className="text-2xl sm:text-3xl font-extrabold tracking-tight"
            style={{ fontFamily: brand.typography.headingFont }}
          >
            {isPayOnLocation
              ? 'Pemesanan Terkonfirmasi (Bayar di Lokasi)'
              : 'Pembayaran Simulasi Berhasil!'}
          </h2>
          <p className="text-xs sm:text-sm opacity-85 max-w-xl mx-auto">
            {transaction.receiptTitle} untuk <strong>{transaction.businessName}</strong> telah diterbitkan secara lokal. Nomor transaksi:{' '}
            <strong className="font-mono">{transaction.id}</strong>
          </p>
          <div className="inline-block px-3 py-1 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 font-mono text-[10px] font-bold">
            DEMO TRANSACTION – NO REAL PAYMENT
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Industry-Specific Post-Payment Highlights */}
          {transaction.postPaymentFeature === 'queue_ticket' && transaction.queueNumber && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Nomor Antrean / Order Ticket Simulasi
                </div>
                <div className="text-3xl font-mono font-extrabold text-emerald-950 mt-0.5">
                  {transaction.queueNumber}
                </div>
                <p className="text-xs text-emerald-800 mt-1">
                  Tunjukkan nomor ini saat kedatangan atau pengambilan di {transaction.businessName}.
                </p>
              </div>
              <span className="material-symbols-outlined text-5xl text-emerald-600/40">
                confirmation_number
              </span>
            </div>
          )}

          {transaction.postPaymentFeature === 'lms_unlock' && (
            <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  Enrollment LMS Aktif (Simulasi)
                </div>
                <div className="text-base font-extrabold text-indigo-950">
                  Akses Materi, Kuis &amp; Sertifikat Kini Terbuka
                </div>
                <p className="text-xs text-indigo-800">
                  Kembali ke halaman SKILLUP Academy untuk langsung menikmati dashboard pembelajaran aktif Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={onBackToWebsite}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  borderRadius: brand.shape.buttonRadius,
                  backgroundColor: brand.palette.primary,
                  color: brand.palette.primaryInk,
                }}
              >
                <span>Buka Dashboard Pembelajaran</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}

          {transaction.postPaymentFeature === 'warranty' && (
            <div className="rounded-2xl bg-blue-50 border border-blue-200 p-5 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue">
                Registrasi Garansi Elektronik Aktif (Simulasi)
              </div>
              <div className="text-sm font-bold text-slate-900">
                Serial Garansi: <span className="font-mono">WRT-{transaction.id.slice(-8)}</span>
              </div>
              <p className="text-xs text-slate-600">
                Perlindungan garansi resmi + paket Care+ tercatat atas nama <strong>{transaction.customer.fullName}</strong>.
              </p>
            </div>
          )}

          {transaction.postPaymentFeature === 'rental_agreement' && (
            <div className="rounded-2xl bg-teal-50 border border-teal-200 p-5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                Rental Agreement Simulation — {transaction.businessName}
              </div>
              <ul className="list-disc list-inside text-xs text-teal-950 space-y-1">
                <li>Penyewa wajib menunjukkan KTP &amp; SIM A asli saat serah terima armada.</li>
                <li>Deposit keamanan {formatIDR(transaction.pricing.depositAmount)} bersifat refundable setelah unit kembali dalam kondisi baik.</li>
                <li>Keterlambatan pengembalian di atas 2 jam dikenakan biaya overtime sesuai tarif harian simulasi.</li>
              </ul>
            </div>
          )}

          {schedule.length > 0 && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Simulasi Jadwal Pembayaran Bertahap
              </div>
              <div className="space-y-2">
                {schedule.map((row) => (
                  <div
                    key={row.stage}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white border border-slate-200 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{row.stage}</div>
                      <div className="text-[11px] text-slate-500">{row.dueNote}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-slate-900">{formatIDR(row.amount)}</div>
                      <div className="text-[10px] font-bold text-emerald-700">{row.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Core Summary Grid */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-2.5 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Pelanggan</span>
              <span className="font-bold text-slate-900 text-right">
                {transaction.customer.fullName} ({transaction.customer.email})
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Metode Pembayaran</span>
              <span className="font-bold text-slate-900 text-right">
                {transaction.paymentMethodLabel}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Skema Pembayaran</span>
              <span className="font-bold text-slate-900 text-right">
                {transaction.pricing.selectedPlan.label}
              </span>
            </div>
            {transaction.details.map((d) => (
              <div key={d.label} className="flex justify-between gap-4">
                <span className="text-slate-500">{d.label}</span>
                <span className="font-semibold text-slate-900 text-right">{d.value}</span>
              </div>
            ))}
            <div className="flex justify-between gap-4 pt-3 border-t border-slate-200 text-sm font-extrabold">
              <span>{isPayOnLocation ? 'Total Tagihan di Lokasi' : 'Total Dibayar (Simulasi)'}</span>
              <span className="text-emerald-700">
                {isPayOnLocation
                  ? formatIDR(transaction.pricing.grossTotal)
                  : formatIDR(transaction.pricing.payableNow)}
              </span>
            </div>
            {transaction.pricing.remainingBalance > 0 && !isPayOnLocation && (
              <div className="flex justify-between gap-4 text-xs text-amber-800 font-semibold">
                <span>Sisa Pelunasan Berikutnya</span>
                <span>{formatIDR(transaction.pricing.remainingBalance)}</span>
              </div>
            )}
          </div>

          {/* Primary Document Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onViewInvoice}
              className="py-3 px-4 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90"
              style={{
                borderRadius: brand.shape.buttonRadius,
                backgroundColor: brand.palette.primary,
                color: brand.palette.primaryInk,
              }}
            >
              <span className="material-symbols-outlined text-base">description</span>
              <span>Lihat Invoice Digital</span>
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
              style={{ borderRadius: brand.shape.buttonRadius }}
            >
              <span className="material-symbols-outlined text-base">history</span>
              <span>Riwayat Transaksi</span>
            </button>
            <button
              type="button"
              onClick={onBackToWebsite}
              className="py-3 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
              style={{ borderRadius: brand.shape.buttonRadius }}
            >
              <span className="material-symbols-outlined text-base">store</span>
              <span>Kembali ke Website</span>
            </button>
          </div>

          {/* Smart Tech Full-Stack Conversion Box */}
          <div className="rounded-2xl bg-navy text-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-blue-soft font-semibold">
              <span className="material-symbols-outlined text-base">rocket_launch</span>
              <span>Wujudkan Sistem Transaksi Nyata untuk Bisnis Anda</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              Ini adalah demo website interaktif. Ingin menerima pesanan, pembayaran, booking, dan pengelolaan data pelanggan secara otomatis? Konsultasikan pengembangan website full-stack dengan Smart Tech.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 pt-0.5">
              <span>
                Rekomendasi Paket:{' '}
                <strong className="text-white">{recommendedPackage.name}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-mono font-semibold text-blue-soft tabular-nums">
                {recommendedPackage.priceDisplay}
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span>Estimasi {recommendedPackage.timeline}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onConsult('Konsultasi Proyek')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue hover:bg-blue-hover text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Konsultasikan Website Full-Stack</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onConsult('Minta Demo')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold border border-white/20 transition-colors cursor-pointer"
              >
                <span>Minta Demo Khusus</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
