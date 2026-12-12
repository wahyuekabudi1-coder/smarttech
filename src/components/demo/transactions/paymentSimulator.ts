import type {
  EWalletProvider,
  PaymentInstructionData,
  PaymentMethodGroup,
  VirtualAccountBank,
} from './transactionTypes';

export const VA_BANKS: { id: VirtualAccountBank; name: string; prefix: string; badge: string }[] = [
  { id: 'BCA', name: 'BCA Virtual Account', prefix: '3901-0000', badge: 'Otomatis 24 Jam' },
  { id: 'Mandiri', name: 'Mandiri Virtual Account', prefix: '8890-0000', badge: 'Livin Ready' },
  { id: 'BNI', name: 'BNI Virtual Account', prefix: '8808-0000', badge: 'Instan' },
  { id: 'BRI', name: 'BRI Virtual Account (BRIVA)', prefix: '2621-0000', badge: 'BRImo Ready' },
  { id: 'Permata', name: 'Permata Virtual Account', prefix: '8562-0000', badge: 'Semua Bank' },
];

export const EWALLET_PROVIDERS: { id: EWalletProvider; name: string; note: string }[] = [
  { id: 'GoPay', name: 'GoPay', note: 'Verifikasi PIN simulasi' },
  { id: 'OVO', name: 'OVO', note: 'Notifikasi push simulasi' },
  { id: 'DANA', name: 'DANA', note: 'Konfirmasi instan simulasi' },
  { id: 'ShopeePay', name: 'ShopeePay', note: 'QR / Redirect simulasi' },
  { id: 'LinkAja', name: 'LinkAja', note: 'Token OTP simulasi' },
];

export const BANK_TRANSFER_ACCOUNTS: { id: VirtualAccountBank; bankName: string; dummyNo: string; holder: string }[] = [
  { id: 'BCA', bankName: 'Bank BCA (Simulasi)', dummyNo: '0000-1234-5678 (DUMMY)', holder: 'PT DEMO BISNIS INDONESIA' },
  { id: 'Mandiri', bankName: 'Bank Mandiri (Simulasi)', dummyNo: '0000-8899-7766 (DUMMY)', holder: 'PT DEMO BISNIS INDONESIA' },
  { id: 'BNI', bankName: 'Bank BNI (Simulasi)', dummyNo: '0000-4455-6677 (DUMMY)', holder: 'PT DEMO BISNIS INDONESIA' },
  { id: 'BRI', bankName: 'Bank BRI (Simulasi)', dummyNo: '0000-3322-1100 (DUMMY)', holder: 'PT DEMO BISNIS INDONESIA' },
];

function randomDigits(len: number): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

export function generateTransactionNumber(slug: string): string {
  const code = slug.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `SIM-${code}-${datePart}-${randomDigits(4)}`;
}

export function buildPaymentInstruction(params: {
  methodGroup: PaymentMethodGroup;
  transactionId: string;
  businessName: string;
  vaBank?: VirtualAccountBank;
  ewallet?: EWalletProvider;
  transferBank?: VirtualAccountBank;
  payOnLocationLabel?: string;
}): PaymentInstructionData {
  const {
    methodGroup,
    transactionId,
    businessName,
    vaBank = 'BCA',
    ewallet = 'GoPay',
    transferBank = 'BCA',
    payOnLocationLabel = 'Bayar di Lokasi',
  } = params;

  const countdownSeconds = 15 * 60;
  const expiresAtIso = new Date(Date.now() + countdownSeconds * 1000).toISOString();

  if (methodGroup === 'qris') {
    return {
      methodGroup,
      methodLabel: 'QRIS (Simulasi)',
      providerName: 'QRIS Nasional Sandbox',
      referenceCode: transactionId,
      qrPayload: `SMARTTECH-DEMO-QRIS|${transactionId}|${businessName}|NO-REAL-PAYMENT`,
      expiresAtIso,
      countdownSeconds,
      steps: [
        'QR Code di bawah adalah visual simulasi (bukan QR pembayaran asli).',
        'Pada implementasi produksi, pelanggan memindai QRIS melalui aplikasi bank atau e-wallet.',
        'Tekan tombol "Simulasikan Pembayaran Berhasil" di bawah untuk melihat status otomatis berubah menjadi PAID.',
      ],
    };
  }

  if (methodGroup === 'virtual_account') {
    const bank = VA_BANKS.find((b) => b.id === vaBank) || VA_BANKS[0];
    const dummyVa = `${bank.prefix}-${randomDigits(4)}-${randomDigits(4)}`;
    return {
      methodGroup,
      methodLabel: `Virtual Account (${bank.id})`,
      providerName: bank.name,
      referenceCode: transactionId,
      accountOrVaNumber: dummyVa,
      expiresAtIso,
      countdownSeconds,
      steps: [
        `Salin nomor Virtual Account dummy ${bank.id}: ${dummyVa}.`,
        'Nomor ini hanya simulasi lokal dan tidak terhubung ke sistem perbankan nyata.',
        'Klik tombol "Simulasikan Pembayaran Berhasil" untuk mensimulasikan callback verifikasi otomatis.',
      ],
    };
  }

  if (methodGroup === 'ewallet') {
    const wallet = EWALLET_PROVIDERS.find((w) => w.id === ewallet) || EWALLET_PROVIDERS[0];
    return {
      methodGroup,
      methodLabel: `E-Wallet (${wallet.name})`,
      providerName: wallet.name,
      referenceCode: transactionId,
      expiresAtIso,
      countdownSeconds,
      steps: [
        `Permintaan otorisasi simulasi dikirim ke aplikasi ${wallet.name}.`,
        'Periksa nominal transaksi dan tekan "Simulasikan Pembayaran Berhasil" untuk menyelesaikan pembayaran demo.',
      ],
    };
  }

  if (methodGroup === 'bank_transfer') {
    const acc =
      BANK_TRANSFER_ACCOUNTS.find((a) => a.id === transferBank) || BANK_TRANSFER_ACCOUNTS[0];
    return {
      methodGroup,
      methodLabel: `Transfer Bank Manual (${acc.id})`,
      providerName: acc.bankName,
      referenceCode: transactionId,
      accountOrVaNumber: `${acc.dummyNo} a.n. ${acc.holder}`,
      expiresAtIso,
      countdownSeconds,
      steps: [
        `Rekening tujuan dummy: ${acc.bankName} — ${acc.dummyNo}.`,
        'Anda dapat mensimulasikan unggah bukti transfer (tidak diunggah ke server mana pun).',
        'Tekan tombol "Simulasikan Pembayaran Berhasil" untuk verifikasi pembayaran demo.',
      ],
    };
  }

  if (methodGroup === 'card') {
    return {
      methodGroup,
      methodLabel: 'Kartu Kredit / Debit (Sandbox)',
      providerName: 'Demo Card Sandbox (4000 **** 4242)',
      referenceCode: transactionId,
      expiresAtIso,
      countdownSeconds,
      steps: [
        'Gunakan data kartu dummy bawaan. Jangan memasukkan nomor kartu asli Anda.',
        'Data kartu tidak pernah disimpan ke browser maupun server.',
        'Tekan tombol "Simulasikan Pembayaran Berhasil" untuk menyelesaikan otorisasi 3DS simulasi.',
      ],
    };
  }

  return {
    methodGroup: 'pay_on_location',
    methodLabel: payOnLocationLabel,
    providerName: `${businessName} — Pembayaran di Tempat`,
    referenceCode: transactionId,
    expiresAtIso,
    countdownSeconds,
    isPayOnLocation: true,
    steps: [
      `Metode "${payOnLocationLabel}" tidak memerlukan transfer online sekarang.`,
      'Konfirmasi pesanan/jadwal akan diterbitkan dengan status menunggu pembayaran di lokasi.',
      'Anda tetap dapat menekan tombol konfirmasi di bawah untuk menyelesaikan alur transaksi simulasi.',
    ],
  };
}
