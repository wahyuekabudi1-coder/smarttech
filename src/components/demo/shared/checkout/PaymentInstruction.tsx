import React, { useState } from 'react';
import { formatIDR } from '../DemoPrimitives';
import type { DemoTransaction } from '../../transactions/transactionTypes';

interface PaymentInstructionProps {
  transaction: DemoTransaction;
  countdownFormatted: string;
  onAttachTransferProof: (fileName: string) => void;
  onNotify: (msg: string) => void;
}

/**
 * Deterministic decorative SVG QR placeholder — explicitly NOT a real scannable payment QR.
 */
const SimulatedQrisGraphic: React.FC<{ code: string }> = ({ code }) => {
  const cells: { x: number; y: number }[] = [];
  for (let r = 0; r < 11; r += 1) {
    for (let c = 0; c < 11; c += 1) {
      const inFinder =
        (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
      const hash = (code.charCodeAt((r * 11 + c) % code.length) + r * 7 + c * 13) % 3;
      if (!inFinder && hash !== 0) {
        cells.push({ x: 16 + c * 14, y: 16 + r * 14 });
      }
    }
  }
  return (
    <div className="inline-flex flex-col items-center p-4 rounded-2xl bg-white border-2 border-dashed border-slate-300 shadow-xs">
      <div className="text-[10px] font-extrabold tracking-widest uppercase text-red-600 mb-2">
        QRIS SIMULASI — BUKAN QR ASLI
      </div>
      <svg width="186" height="186" viewBox="0 0 186 186" role="img" aria-label="Simulated QRIS placeholder">
        <rect width="186" height="186" rx="10" fill="#ffffff" />
        {/* 3 Finder squares */}
        {[
          { x: 14, y: 14 },
          { x: 130, y: 14 },
          { x: 14, y: 130 },
        ].map((f) => (
          <g key={`${f.x}-${f.y}`}>
            <rect x={f.x} y={f.y} width="42" height="42" rx="6" fill="none" stroke="#0f172a" strokeWidth="6" />
            <rect x={f.x + 12} y={f.y + 12} width="18" height="18" rx="3" fill="#0f172a" />
          </g>
        ))}
        {cells.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x}
            y={cell.y}
            width="10"
            height="10"
            rx="2"
            fill="#1e293b"
          />
        ))}
        {/* Center DEMO stamp */}
        <rect x="61" y="79" width="64" height="28" rx="6" fill="#0f172a" />
        <text
          x="93"
          y="97"
          textAnchor="middle"
          fill="#fbbf24"
          fontSize="11"
          fontWeight="bold"
          fontFamily="monospace"
        >
          DEMO QR
        </text>
      </svg>
      <div className="text-[10px] font-mono text-slate-500 mt-2">
        DEMO TRANSACTION – NO REAL PAYMENT
      </div>
    </div>
  );
};

export const PaymentInstruction: React.FC<PaymentInstructionProps> = ({
  transaction,
  countdownFormatted,
  onAttachTransferProof,
  onNotify,
}) => {
  const { instruction, pricing } = transaction;
  const [cardHolder, setCardHolder] = useState(transaction.customer.fullName || 'DEMO SANDBOX USER');
  const [dummyCardNumber, setDummyCardNumber] = useState('4000 0000 0000 4242');
  const [dummyExpiry, setDummyExpiry] = useState('12/29');
  const [dummySecCode, setDummySecCode] = useState('000');
  const [ewalletPhone, setEwalletPhone] = useState(transaction.customer.phone || '0812-0000-0000');

  const handleCopy = (val: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => undefined);
    }
    onNotify(`Disalin ke clipboard (Simulasi): ${val}`);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
            Instruksi Pembayaran Simulasi
          </span>
          <h2 className="text-lg font-extrabold text-slate-900 mt-1">
            {instruction.providerName}
          </h2>
          <div className="font-mono text-xs text-slate-500 mt-0.5">
            ID Transaksi: <strong>{transaction.id}</strong>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-slate-500">Batas Waktu Simulasi</div>
          <div className="font-mono text-lg font-extrabold text-amber-700">{countdownFormatted}</div>
        </div>
      </div>

      {/* Amount Banner */}
      <div className="rounded-xl bg-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] text-slate-300">Nominal Pembayaran Sekarang</div>
          <div className="text-2xl font-extrabold text-white">
            {pricing.selectedPlan.isUnpaidOnLocation
              ? 'Rp 0 (Bayar di Lokasi)'
              : formatIDR(pricing.payableNow)}
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold">
          {instruction.methodLabel}
        </span>
      </div>

      {/* Method-specific Interactive Panel */}
      {instruction.methodGroup === 'qris' && (
        <div className="flex flex-col items-center text-center space-y-3 py-2">
          <SimulatedQrisGraphic code={transaction.id} />
          <p className="text-xs text-slate-600 max-w-md">
            Gunakan panel kontrol <strong>Payment Simulator</strong> di bawah untuk mensimulasikan pembayaran QRIS berhasil, gagal, atau kedaluwarsa.
          </p>
        </div>
      )}

      {instruction.methodGroup === 'virtual_account' && instruction.accountOrVaNumber && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Nomor Virtual Account Dummy ({instruction.providerName})
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xl font-extrabold text-slate-900 tracking-wider">
              {instruction.accountOrVaNumber}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(instruction.accountOrVaNumber!)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">content_copy</span>
              <span>Salin VA Dummy</span>
            </button>
          </div>
          <div className="text-[11px] text-amber-800 font-medium">
            * Nomor VA di atas adalah nomor acak lokal untuk pengujian demo dan tidak terdaftar di bank mana pun.
          </div>
        </div>
      )}

      {instruction.methodGroup === 'ewallet' && (
        <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4 space-y-3">
          <div className="text-xs font-bold text-slate-900">
            Simulasi Otorisasi {instruction.providerName}
          </div>
          <label className="block max-w-sm">
            <span className="text-[11px] font-semibold text-slate-700">
              Nomor HP Akun {instruction.providerName} (Dummy)
            </span>
            <input
              type="tel"
              value={ewalletPhone}
              onChange={(e) => setEwalletPhone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-mono"
            />
          </label>
          <div className="text-[11px] text-slate-600">
            Notifikasi konfirmasi simulasi siap dieksekusi melalui tombol <strong>Simulasikan Pembayaran Berhasil</strong> di bawah.
          </div>
        </div>
      )}

      {instruction.methodGroup === 'bank_transfer' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Rekening Tujuan Transfer (Dummy)
            </div>
            <div className="font-mono text-sm font-extrabold text-slate-900">
              {instruction.accountOrVaNumber}
            </div>
            <div className="text-[11px] text-slate-500">
              Cantumkan berita acara: <strong>{transaction.id}</strong>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-4 space-y-2.5">
            <div className="text-xs font-bold text-emerald-950">
              Unggah Bukti Transfer Simulasi (Opsional)
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const mockFile = `bukti-transfer-simulasi-${transaction.id.slice(-4)}.png`;
                  onAttachTransferProof(mockFile);
                  onNotify(`Lampiran simulasi "${mockFile}" ditambahkan.`);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">upload_file</span>
                <span>Simulasikan Unggah Bukti Transfer</span>
              </button>
              {transaction.transferProofFileName && (
                <span className="text-xs font-semibold text-emerald-800">
                  ✓ Terlampir: {transaction.transferProofFileName}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {instruction.methodGroup === 'card' && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="p-2.5 rounded-lg bg-amber-100 border border-amber-300 text-[11px] text-amber-950 font-semibold">
            LINGKUNGAN SANDBOX: Jangan masukkan kartu kredit/debit asli. Gunakan data kartu dummy bawaan di bawah. Data tidak disimpan.
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">Nama Pemegang Kartu (Dummy)</span>
              <input
                type="text"
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">Nomor Kartu Dummy</span>
              <input
                type="text"
                value={dummyCardNumber}
                onChange={(e) => setDummyCardNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">Masa Berlaku Dummy</span>
              <input
                type="text"
                value={dummyExpiry}
                onChange={(e) => setDummyExpiry(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">Kode Keamanan 3-Digit (Dummy)</span>
              <input
                type="text"
                maxLength={4}
                value={dummySecCode}
                onChange={(e) => setDummySecCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
              />
            </label>
          </div>
        </div>
      )}

      {instruction.methodGroup === 'pay_on_location' && (
        <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 space-y-2 text-xs text-indigo-950">
          <div className="font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-base text-indigo-700">storefront</span>
            <span>Konfirmasi Pembayaran di Lokasi (Belum Lunas)</span>
          </div>
          <p className="leading-relaxed">
            Pesanan / reservasi Anda akan berstatus <strong>Terkonfirmasi — Bayar di Lokasi</strong>. Tunjukkan nomor referensi <strong>{transaction.id}</strong> saat kedatangan atau penyerahan layanan.
          </p>
        </div>
      )}

      {/* Step-by-step instructions */}
      <div className="border-t border-slate-100 pt-4 space-y-2">
        <div className="text-xs font-bold text-slate-800">Panduan Simulasi Pembayaran:</div>
        <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600">
          {instruction.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
    </div>
  );
};
