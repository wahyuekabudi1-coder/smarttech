import React from 'react';
import type { DemoTransaction, TransactionStatus } from '../../transactions/transactionTypes';

interface PaymentSimulatorProps {
  transaction: DemoTransaction;
  onSimulateSuccess: () => void;
  onSimulateFailed: () => void;
  onSimulateExpired: () => void;
  onRetryPayment: () => void;
  onChangeMethod: () => void;
}

export const StatusBadge: React.FC<{ status: TransactionStatus; isPayOnLocation?: boolean }> = ({
  status,
  isPayOnLocation,
}) => {
  const map: Record<TransactionStatus, { label: string; cls: string }> = {
    pending: { label: 'Pending', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
    waiting_payment: {
      label: 'Waiting for Payment',
      cls: 'bg-amber-50 text-amber-800 border-amber-300',
    },
    processing: { label: 'Processing...', cls: 'bg-blue-50 text-blue border-blue/30' },
    paid: {
      label: isPayOnLocation ? 'CONFIRMED – BAYAR DI LOKASI' : 'PAID – SIMULATION',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    },
    failed: { label: 'FAILED – SIMULATION', cls: 'bg-red-50 text-red-700 border-red-300' },
    expired: { label: 'EXPIRED – SIMULATION', cls: 'bg-stone-100 text-stone-700 border-stone-300' },
  };
  const info = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap ${info.cls}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {info.label}
    </span>
  );
};

export const PaymentSimulator: React.FC<PaymentSimulatorProps> = ({
  transaction,
  onSimulateSuccess,
  onSimulateFailed,
  onSimulateExpired,
  onRetryPayment,
  onChangeMethod,
}) => {
  const { status, instruction } = transaction;

  return (
    <div className="bg-slate-900 text-white rounded-2xl border border-slate-700 p-5 sm:p-6 space-y-4 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold">
            Smart Tech Payment Simulator · Sandbox Control
          </div>
          <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
            Panel Kontrol Status Pembayaran Simulasi
          </h3>
        </div>
        <StatusBadge status={status} isPayOnLocation={instruction.isPayOnLocation} />
      </div>

      {status === 'processing' && (
        <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-700 border-t-emerald-400 animate-spin" />
          <div className="text-sm font-bold text-white">Memverifikasi Pembayaran Simulasi...</div>
          <p className="text-xs text-slate-400">
            Menjalankan simulasi webhook &amp; penerbitan invoice digital lokal.
          </p>
        </div>
      )}

      {(status === 'waiting_payment' || status === 'pending') && (
        <div className="space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            Pilih skenario pengujian di bawah untuk mencoba respon sistem saat pembayaran{' '}
            <strong>Berhasil</strong>, <strong>Gagal</strong>, atau <strong>Kedaluwarsa</strong>.
            Tombol ini hanya aktif di lingkungan demo.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onSimulateSuccess}
              className="sm:col-span-3 py-3.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-lg">check_circle</span>
              <span>
                {instruction.isPayOnLocation
                  ? 'Simulasikan Konfirmasi Bayar di Lokasi'
                  : 'Simulasikan Pembayaran Berhasil (DEMO)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onSimulateFailed}
              className="py-2.5 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/40 text-red-200 font-semibold text-xs cursor-pointer transition-colors"
            >
              Simulasikan Pembayaran Gagal
            </button>

            <button
              type="button"
              onClick={onSimulateExpired}
              className="py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 font-semibold text-xs cursor-pointer transition-colors"
            >
              Simulasikan Kedaluwarsa
            </button>

            <button
              type="button"
              onClick={onChangeMethod}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
            >
              Ubah Metode Bayar
            </button>
          </div>
        </div>
      )}

      {status === 'failed' && (
        <div className="rounded-xl bg-red-950/60 border border-red-500/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-red-300 font-bold text-sm">
            <span className="material-symbols-outlined">cancel</span>
            <span>Simulasi Pembayaran Gagal</span>
          </div>
          <p className="text-xs text-red-100/85 leading-relaxed">
            Transaksi <strong>{transaction.id}</strong> disimulasikan ditolak oleh penyedia kanal pembayaran (misalnya saldo tidak cukup atau otorisasi dibatalkan). Anda dapat mencoba kembali atau mengganti metode pembayaran.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={onRetryPayment}
              className="px-4 py-2.5 rounded-xl bg-white text-slate-950 font-bold text-xs cursor-pointer"
            >
              Coba Bayar Ulang
            </button>
            <button
              type="button"
              onClick={onChangeMethod}
              className="px-4 py-2.5 rounded-xl bg-slate-800 text-white border border-slate-600 font-semibold text-xs cursor-pointer"
            >
              Ganti Metode Pembayaran
            </button>
          </div>
        </div>
      )}

      {status === 'expired' && (
        <div className="rounded-xl bg-amber-950/60 border border-amber-500/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <span className="material-symbols-outlined">timer_off</span>
            <span>Simulasi Pembayaran Kedaluwarsa (Expired)</span>
          </div>
          <p className="text-xs text-amber-100/85 leading-relaxed">
            Batas waktu pembayaran untuk transaksi <strong>{transaction.id}</strong> telah berakhir dalam simulasi. Silakan buat ulang instruksi pembayaran baru.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={onRetryPayment}
              className="px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Buat Instruksi Pembayaran Baru
            </button>
            <button
              type="button"
              onClick={onChangeMethod}
              className="px-4 py-2.5 rounded-xl bg-slate-800 text-white border border-slate-600 font-semibold text-xs cursor-pointer"
            >
              Pilih Metode Lain
            </button>
          </div>
        </div>
      )}

      <div className="text-[10px] font-mono text-slate-400 text-center pt-1 border-t border-slate-800">
        DEMO TRANSACTION – NO REAL PAYMENT
      </div>
    </div>
  );
};
