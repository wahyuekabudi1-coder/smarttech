import type {
  DemoIndustryPaymentProfile,
  PaymentPlanId,
  PricingBreakdown,
  ShippingMethodOption,
} from './transactionTypes';

const STANDARD_RETAIL_SHIPPING: ShippingMethodOption[] = [
  { id: 'reg', label: 'Reguler Kurir (JNE / SiCepat)', eta: '2–4 Hari Kerja', cost: 22000 },
  { id: 'exp', label: 'Express Next-Day', eta: '1 Hari Kerja', cost: 42000 },
  { id: 'same', label: 'Instant / Same-Day Kurir', eta: '3–6 Jam', cost: 58000 },
];

const GROCERY_SHIPPING: ShippingMethodOption[] = [
  { id: 'slot-1', label: 'FreshMart Cold-Chain Slot Pagi', eta: '09:00 – 11:00 WIB', cost: 15000 },
  { id: 'slot-2', label: 'FreshMart Cold-Chain Slot Sore', eta: '15:00 – 17:00 WIB', cost: 15000 },
  { id: 'exp-1h', label: 'Express 60 Menit (Chiller Box)', eta: '±60 Menit', cost: 28000 },
];

const FURNITURE_SHIPPING: ShippingMethodOption[] = [
  { id: 'jabo', label: 'Armada Khusus + Perakitan (Jabodetabek)', eta: '3–5 Hari Kerja', cost: 250000 },
  { id: 'jawa', label: 'Kargo Kayu Terasuransi (Pulau Jawa)', eta: '5–8 Hari Kerja', cost: 550000 },
  { id: 'pickup', label: 'Ambil Sendiri di Showroom KAYU', eta: 'Sesuai Janji Temu', cost: 0 },
];

export const INDUSTRY_PAYMENT_PROFILES: Record<string, DemoIndustryPaymentProfile> = {
  // === KATEGORI 1: RETAIL & E-COMMERCE ===
  'toko-baju': {
    slug: 'toko-baju',
    checkoutTitle: 'Checkout Pesanan Fashion — AURA Atelier',
    ctaLabel: 'Checkout & Bayar Sekarang',
    payNowButtonLabel: 'Bayar Sekarang',
    receiptTitle: 'Digital Fashion Sales Invoice',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'bank_transfer', 'card'],
    paymentPlans: [{ id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Pesanan langsung diproses & dikemas butik.', ratio: 1 }],
    supportsShipping: true,
    shippingOptions: STANDARD_RETAIL_SHIPPING,
    vouchers: [
      { code: 'AURA10', label: 'Diskon Member 10%', discountType: 'percent', value: 10 },
      { code: 'NEWSEASON', label: 'Potongan Rp 50.000', discountType: 'fixed', value: 50000, minSubtotal: 300000 },
    ],
    taxLabel: 'PPN (11%)',
    taxRate: 0.11,
    postPaymentFeature: 'standard',
  },
  'toko-sepatu': {
    slug: 'toko-sepatu',
    checkoutTitle: 'Checkout Pesanan Footwear — STRIDE Lab',
    ctaLabel: 'Checkout & Bayar Sekarang',
    payNowButtonLabel: 'Bayar Sekarang',
    receiptTitle: 'Digital Footwear Sales Invoice',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'bank_transfer', 'card'],
    paymentPlans: [{ id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Garansi tukar ukuran EU dalam 14 hari.', ratio: 1 }],
    supportsShipping: true,
    shippingOptions: STANDARD_RETAIL_SHIPPING,
    vouchers: [{ code: 'STRIDE50', label: 'Potongan Rp 50.000', discountType: 'fixed', value: 50000 }],
    taxLabel: 'PPN (11%)',
    taxRate: 0.11,
    postPaymentFeature: 'standard',
  },
  'elektronik': {
    slug: 'elektronik',
    checkoutTitle: 'Checkout Gadget & Garansi — TECHNOVA Store',
    ctaLabel: 'Checkout & Bayar Sekarang',
    payNowButtonLabel: 'Bayar Sekarang',
    receiptTitle: 'Invoice & Sertifikat Garansi Resmi',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'bank_transfer', 'card'],
    paymentPlans: [{ id: 'full', label: 'Pembayaran Penuh (Termasuk Proteksi)', description: 'Aktivasi nomor seri garansi resmi setelah lunas.', ratio: 1 }],
    supportsShipping: true,
    shippingOptions: [
      { id: 'ins-reg', label: 'Kurir Terasuransi + Packing Kayu', eta: '1–3 Hari Kerja', cost: 45000 },
      { id: 'ins-same', label: 'Instant Kurir Terasuransi', eta: '2–4 Jam', cost: 75000 },
    ],
    vouchers: [{ code: 'TECH100', label: 'Cashback Instant Rp 100.000', discountType: 'fixed', value: 100000, minSubtotal: 1000000 }],
    taxLabel: 'PPN (11%)',
    taxRate: 0.11,
    postPaymentFeature: 'warranty',
  },
  'supermarket': {
    slug: 'supermarket',
    checkoutTitle: 'Checkout Belanja Harian — FRESHMART',
    ctaLabel: 'Checkout & Bayar Sekarang',
    payNowButtonLabel: 'Bayar Sekarang',
    receiptTitle: 'Digital Grocery Receipt',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'card', 'pay_on_location'],
    payOnLocationLabel: 'Bayar saat Pengiriman (COD Simulasi)',
    payOnLocationNote: 'Pembayaran dilakukan ke kurir FreshMart saat pesanan tiba di rumah Anda.',
    paymentPlans: [{ id: 'full', label: 'Pembayaran Penuh', description: 'Pesanan disiapkan sesuai slot pengiriman pilihan.', ratio: 1 }],
    supportsShipping: true,
    shippingOptions: GROCERY_SHIPPING,
    vouchers: [{ code: 'FRESH15', label: 'Promo Sayur & Buah 15%', discountType: 'percent', value: 15 }],
    serviceFeeLabel: 'Biaya Kemasan Chiller',
    serviceFeeAmount: 5000,
    postPaymentFeature: 'standard',
  },
  'skincare': {
    slug: 'skincare',
    checkoutTitle: 'Checkout Skincare & Bundle — Lumina Botanica',
    ctaLabel: 'Checkout & Bayar Sekarang',
    payNowButtonLabel: 'Bayar Sekarang',
    receiptTitle: 'Digital Skincare Order Invoice',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'bank_transfer', 'card'],
    paymentPlans: [{ id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Gratis sampel travel-size setiap transaksi.', ratio: 1 }],
    supportsShipping: true,
    shippingOptions: STANDARD_RETAIL_SHIPPING,
    vouchers: [{ code: 'GLOW20', label: 'Voucher Clean Beauty 20%', discountType: 'percent', value: 20 }],
    taxLabel: 'PPN (11%)',
    taxRate: 0.11,
    postPaymentFeature: 'standard',
  },
  'furniture': {
    slug: 'furniture',
    checkoutTitle: 'Checkout Furniture & Produksi — KAYU Living',
    ctaLabel: 'Checkout & Bayar Sekarang',
    payNowButtonLabel: 'Lanjutkan Pembayaran',
    receiptTitle: 'Furniture Order & Production Invoice',
    allowedMethods: ['virtual_account', 'bank_transfer', 'qris', 'card'],
    paymentPlans: [
      { id: 'dp', label: 'Uang Muka / DP Produksi (30%)', description: 'Bayar 30% sekarang, pelunasan 70% sebelum pengiriman.', ratio: 0.3 },
      { id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Langsung lunas termasuk jadwal perakitan.', ratio: 1 },
    ],
    supportsShipping: true,
    shippingOptions: FURNITURE_SHIPPING,
    vouchers: [{ code: 'KAYU5', label: 'Diskon Home Living 5%', discountType: 'percent', value: 5 }],
    taxLabel: 'PPN (11%)',
    taxRate: 0.11,
    postPaymentFeature: 'standard',
  },

  // === KATEGORI 2: AUTOMOTIVE & WORKSHOP ===
  'bengkel': {
    slug: 'bengkel',
    checkoutTitle: 'Konfirmasi Booking Servis — AutoSpeed Garage',
    ctaLabel: 'Konfirmasi Booking / Bayar Booking Fee',
    payNowButtonLabel: 'Konfirmasi & Bayar Servis',
    receiptTitle: 'Service Booking Receipt',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'bank_transfer', 'pay_on_location'],
    payOnLocationLabel: 'Bayar Setelah Servis di Bengkel',
    payOnLocationNote: 'Slot mekanik dikunci. Tagihan final dibayarkan setelah kendaraan selesai dicek & disetujui.',
    paymentPlans: [
      { id: 'booking_fee', label: 'Booking Fee Slot Mekanik (Rp 100.000)', description: 'Mengunci jadwal & bay servis, memotong tagihan final.', fixedAmount: 100000 },
      { id: 'dp', label: 'DP Servis (30% Estimasi)', description: 'Uang muka untuk pemesanan sparepart & oli.', ratio: 0.3 },
      { id: 'full', label: 'Pembayaran Penuh Sesuai Estimasi', description: 'Bayar penuh sesuai paket servis yang dipilih.', ratio: 1 },
      { id: 'pay_at_location', label: 'Bayar Setelah Servis (Belum Lunas)', description: 'Tanpa pembayaran online, bayar langsung di kasir bengkel.', ratio: 0, isUnpaidOnLocation: true },
    ],
    supportsShipping: false,
    estimationDisclaimer:
      'Nominal ini merupakan estimasi biaya awal berdasarkan jenis servis yang dipilih. Segala temuan perbaikan atau penggantian suku cadang tambahan saat inspeksi wajib memperoleh persetujuan pelanggan terlebih dahulu sebelum tagihan final diterbitkan.',
    postPaymentFeature: 'queue_ticket',
  },
  'detailing': {
    slug: 'detailing',
    checkoutTitle: 'Booking Auto Detailing — GlossPro Auto Care',
    ctaLabel: 'Konfirmasi Booking Detailing',
    payNowButtonLabel: 'Bayar Booking Detailing',
    receiptTitle: 'Detailing Service Invoice',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'card', 'pay_on_location'],
    payOnLocationLabel: 'Bayar di Studio saat Penyerahan Mobil',
    payOnLocationNote: 'Pelunasan dilakukan di studio GlossPro setelah inspeksi kondisi cat kendaraan.',
    paymentPlans: [
      { id: 'dp', label: 'DP Booking Studio (30%)', description: 'Mengunci dust-free bay & tim detailer.', ratio: 0.3 },
      { id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Langsung lunas tanpa antre kasir saat ambil mobil.', ratio: 1 },
    ],
    supportsShipping: false,
    postPaymentFeature: 'standard',
  },

  // === KATEGORI 3: TRANSPORTATION & RENTAL ===
  'rental-mobil': {
    slug: 'rental-mobil',
    checkoutTitle: 'Checkout Sewa Armada — DRIVEON Rent',
    ctaLabel: 'Book Now / Pay Deposit',
    payNowButtonLabel: 'Bayar Sewa & Kunci Armada',
    receiptTitle: 'Rental Agreement Simulation & Invoice',
    allowedMethods: ['virtual_account', 'qris', 'ewallet', 'bank_transfer', 'card', 'pay_on_location'],
    payOnLocationLabel: 'Bayar saat Kendaraan Diterima',
    payOnLocationNote: 'Verifikasi SIM/KTP dan pelunasan dilakukan saat serah terima unit kendaraan.',
    paymentPlans: [
      { id: 'dp', label: 'DP Sewa (30%) + Deposit Keamanan', description: 'Sisa sewa dibayar saat serah terima armada.', ratio: 0.3 },
      { id: 'full', label: 'Pembayaran Penuh + Deposit Keamanan', description: 'Serah terima cepat tanpa proses pembayaran di lokasi.', ratio: 1 },
      { id: 'deposit', label: 'Deposit Penguncian Armada Saja', description: 'Bayar uang jaminan Rp 500.000 (refundable setelah kembali).', fixedAmount: 500000 },
    ],
    supportsShipping: false,
    depositAmount: 500000,
    depositLabel: 'Security Deposit (Refundable)',
    postPaymentFeature: 'rental_agreement',
  },
  'airport-transfer': {
    slug: 'airport-transfer',
    checkoutTitle: 'Konfirmasi Transfer Bandara — PRIME Transfer',
    ctaLabel: 'Book Transfer & Pay Now',
    payNowButtonLabel: 'Bayar & Konfirmasi Chauffeur',
    receiptTitle: 'Executive Transfer Confirmation',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'card', 'bank_transfer'],
    paymentPlans: [{ id: 'full', label: 'Pembayaran Penuh (All-Inclusive)', description: 'Termasuk tol bandara, parkir, dan gratis tunggu 60 menit.', ratio: 1 }],
    supportsShipping: false,
    serviceFeeLabel: 'Meet & Greet Terminal Handling',
    serviceFeeAmount: 35000,
    postPaymentFeature: 'itinerary_pass',
  },

  // === KATEGORI 4: HOTEL & HOSPITALITY ===
  'hotel-resort': {
    slug: 'hotel-resort',
    checkoutTitle: 'Reservasi Kamar — GRAND ARUNA Resort',
    ctaLabel: 'Reserve Room / Complete Booking',
    payNowButtonLabel: 'Complete Booking & Pay',
    receiptTitle: 'Hotel Booking Confirmation',
    allowedMethods: ['card', 'virtual_account', 'qris', 'bank_transfer', 'pay_on_location'],
    payOnLocationLabel: 'Pay at Hotel (Bayar saat Check-in)',
    payOnLocationNote: 'Reservasi kamar terjamin hingga pukul 18:00 WITA. Pembayaran penuh saat check-in di resepsionis.',
    paymentPlans: [
      { id: 'full', label: 'Bayar Penuh (Instant Confirmation)', description: 'Konfirmasi instan dengan akses express check-in.', ratio: 1 },
      { id: 'deposit', label: 'Deposit Reservasi (35%)', description: 'Bayar deposit sekarang, sisa pelunasan saat check-in.', ratio: 0.35 },
      { id: 'pay_at_location', label: 'Pay at Hotel (Belum Lunas)', description: 'Bayar penuh saat check-in di hotel.', ratio: 0, isUnpaidOnLocation: true },
    ],
    supportsShipping: false,
    postPaymentFeature: 'itinerary_pass',
  },
  'villa-homestay': {
    slug: 'villa-homestay',
    checkoutTitle: 'Reservasi Villa Privat — VILLA NATURE',
    ctaLabel: 'Reserve Villa & Complete Payment',
    payNowButtonLabel: 'Konfirmasi & Bayar Villa',
    receiptTitle: 'Villa Reservation Receipt',
    allowedMethods: ['virtual_account', 'bank_transfer', 'qris', 'card'],
    paymentPlans: [
      { id: 'dp', label: 'DP Penguncian Tanggal (40%)', description: 'Tanggal kalender langsung dikunci, pelunasan H-3.', ratio: 0.4 },
      { id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Termasuk welcome drink & late check-out request.', ratio: 1 },
    ],
    supportsShipping: false,
    serviceFeeLabel: 'Villa Preparation & Cleaning',
    serviceFeeAmount: 150000,
    postPaymentFeature: 'itinerary_pass',
  },

  // === KATEGORI 5: FOOD & BEVERAGE ===
  'restoran': {
    slug: 'restoran',
    checkoutTitle: 'Konfirmasi Pesanan / Meja — Nusantara Bistro',
    ctaLabel: 'Place Order / Pay Now',
    payNowButtonLabel: 'Place Order & Pay Now',
    receiptTitle: 'Restaurant Order Receipt',
    allowedMethods: ['qris', 'ewallet', 'virtual_account', 'card', 'pay_on_location'],
    payOnLocationLabel: 'Bayar di Kasir Restoran',
    payOnLocationNote: 'Pesanan atau reservasi meja tercatat; pembayaran dapat diselesaikan di kasir Nusantara Bistro.',
    paymentPlans: [{ id: 'full', label: 'Bayar Sekarang (Skip Kasir)', description: 'Pesanan langsung masuk antrean dapur.', ratio: 1 }],
    supportsShipping: false,
    postPaymentFeature: 'queue_ticket',
  },
  'kafe': {
    slug: 'kafe',
    checkoutTitle: 'Checkout Pre-Order Kopi — Kopi Seduh Jiwa',
    ctaLabel: 'Place Order / Pay Now',
    payNowButtonLabel: 'Bayar & Ambil Nomor Antrean',
    receiptTitle: 'Coffee Bar Order & Queue Ticket',
    allowedMethods: ['qris', 'ewallet', 'virtual_account', 'pay_on_location'],
    payOnLocationLabel: 'Bayar saat Pengambilan di Coffee Bar',
    payOnLocationNote: 'Bayar di kasir saat mengambil pesanan Anda sesuai slot pickup.',
    paymentPlans: [{ id: 'full', label: 'Bayar Sekarang (Ambil Tanpa Antre)', description: 'Barista langsung menyeduh sesuai jadwal pickup.', ratio: 1 }],
    supportsShipping: false,
    postPaymentFeature: 'queue_ticket',
  },

  // === KATEGORI 6: TRAVEL & TOURISM ===
  'travel-agency': {
    slug: 'travel-agency',
    checkoutTitle: 'Booking Paket Wisata — EXPLORE Indonesia',
    ctaLabel: 'Book Trip / Pay Now',
    payNowButtonLabel: 'Book Trip & Bayar Sekarang',
    receiptTitle: 'Travel Itinerary & Official Invoice',
    allowedMethods: ['virtual_account', 'bank_transfer', 'qris', 'ewallet', 'card'],
    paymentPlans: [
      { id: 'dp', label: 'DP Pendaftaran Trip (30%)', description: 'Mengunci kuota peserta & akomodasi, pelunasan H-7.', ratio: 0.3 },
      { id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Langsung terbit e-voucher itinerary perjalanan.', ratio: 1 },
    ],
    supportsShipping: false,
    postPaymentFeature: 'itinerary_pass',
  },
  'adventure-tour': {
    slug: 'adventure-tour',
    checkoutTitle: 'Booking Ekspedisi Outdoor — ADVENTURE X',
    ctaLabel: 'Book Expedition / Pay Now',
    payNowButtonLabel: 'Kunci Kuota & Bayar',
    receiptTitle: 'Adventure Booking Confirmation',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'bank_transfer'],
    paymentPlans: [
      { id: 'dp', label: 'DP Ekspedisi (50%)', description: 'Mengunci kuota pemandu & perlengkapan sewa.', ratio: 0.5 },
      { id: 'full', label: 'Pembayaran Penuh (100%)', description: 'Semua logistik & asuransi aktivitas langsung aktif.', ratio: 1 },
    ],
    supportsShipping: false,
    postPaymentFeature: 'itinerary_pass',
  },

  // === KATEGORI 7: PROPERTY & REAL ESTATE ===
  'properti': {
    slug: 'properti',
    checkoutTitle: 'Konfirmasi Survei & Ilustrasi Booking Fee — Grand Horizon',
    ctaLabel: 'Konfirmasi Survei / Simulasi Booking Fee',
    payNowButtonLabel: 'Konfirmasi Permintaan Properti',
    receiptTitle: 'Property Survey & Booking Illustration Receipt',
    allowedMethods: ['virtual_account', 'bank_transfer', 'pay_on_location'],
    payOnLocationLabel: 'Tanpa Pembayaran Online (Survei Lokasi Gratis)',
    payOnLocationNote: 'Pembelian properti tidak dilakukan secara langsung online. Jadwal survei lokasi bersama agen sepenuhnya gratis.',
    paymentPlans: [
      { id: 'survey_only', label: 'Jadwalkan Survei Lokasi Saja (Rp 0 — Gratis)', description: 'Kirim permintaan kunjungan properti tanpa pembayaran apa pun.', fixedAmount: 0, isUnpaidOnLocation: true },
      { id: 'booking_fee', label: 'Simulasi Booking Fee Unit (Rp 5.000.000 — Ilustrasi)', description: 'Hanya ilustrasi mekanisme kunci harga unit sementara, bukan transaksi properti nyata.', fixedAmount: 5000000 },
    ],
    supportsShipping: false,
    estimationDisclaimer:
      'Ilustrasi semata: Pembelian properti sungguhan memerlukan verifikasi legalitas (SHM/PPJB) dan notaris. Simulasi Booking Fee di atas hanya menggambarkan fitur sistem properti jika developer/agensi mengaktifkannya.',
    postPaymentFeature: 'standard',
  },
  'developer-properti': {
    slug: 'developer-properti',
    checkoutTitle: 'Booking Fee (NUP) & Jadwal Pembayaran — HORIZON Residence',
    ctaLabel: 'Simulasi Booking Fee (NUP)',
    payNowButtonLabel: 'Bayar Booking Fee NUP (Simulasi)',
    receiptTitle: 'Unit Booking Confirmation & Payment Schedule',
    allowedMethods: ['virtual_account', 'bank_transfer', 'qris'],
    paymentPlans: [
      { id: 'booking_fee', label: 'Booking Fee / NUP Kavling (Rp 15.000.000)', description: 'Mengunci nomor kavling pilihan Anda (refundable sesuai syarat simulasi).', fixedAmount: 15000000 },
    ],
    supportsShipping: false,
    estimationDisclaimer:
      'Booking Fee (NUP) bersifat ilustrasi simulasi untuk menunjukkan alur reservasi kavling developer beserta jadwal pembayaran bertahap.',
    postPaymentFeature: 'payment_schedule',
  },

  // === KATEGORI 8: HEALTH & WELLNESS ===
  'klinik-medis': {
    slug: 'klinik-medis',
    checkoutTitle: 'Konfirmasi Appointment Dokter — MEDICARE Clinic',
    ctaLabel: 'Confirm Appointment / Pay Now',
    payNowButtonLabel: 'Konfirmasi & Terbitkan Antrean',
    receiptTitle: 'Medical Appointment Queue Receipt',
    allowedMethods: ['qris', 'ewallet', 'virtual_account', 'pay_on_location'],
    payOnLocationLabel: 'Bayar di Kasir Klinik saat Kunjungan',
    payOnLocationNote: 'Nomor antrean simulasi tetap terbit sekarang. Biaya konsultasi/tindakan dibayar di klinik.',
    paymentPlans: [
      { id: 'full', label: 'Bayar Online Simulasi (Express Check-in)', description: 'Langsung menuju poli tanpa antre kasir pendaftaran.', ratio: 1 },
      { id: 'pay_at_location', label: 'Bayar di Klinik (Belum Lunas)', description: 'Daftar antrean online, pembayaran dilakukan di klinik.', ratio: 0, isUnpaidOnLocation: true },
    ],
    supportsShipping: false,
    estimationDisclaimer:
      'Privasi medis terjaga: Demo ini tidak meminta diagnosis atau rekam medis sensitif. Estimasi biaya hanya mencakup konsultasi & layanan administrasi awal.',
    postPaymentFeature: 'queue_ticket',
  },
  'klinik-gigi': {
    slug: 'klinik-gigi',
    checkoutTitle: 'Konfirmasi Appointment Gigi — DENTALUX',
    ctaLabel: 'Confirm Appointment / Pay Now',
    payNowButtonLabel: 'Konfirmasi & Bayar Treatment',
    receiptTitle: 'Dental Appointment Receipt',
    allowedMethods: ['qris', 'ewallet', 'virtual_account', 'card', 'pay_on_location'],
    payOnLocationLabel: 'Bayar di Studio DENTALUX',
    payOnLocationNote: 'Pembayaran penuh dilakukan setelah tindakan selesai di studio DENTALUX.',
    paymentPlans: [
      { id: 'booking_fee', label: 'Booking Deposit Slot (Rp 100.000)', description: 'Memotong total biaya perawatan saat di studio.', fixedAmount: 100000 },
      { id: 'full', label: 'Bayar Penuh Sesuai Paket', description: 'Perawatan langsung terjadwal tanpa proses kasir ulang.', ratio: 1 },
      { id: 'pay_at_location', label: 'Bayar di Klinik (Belum Lunas)', description: 'Konfirmasi slot tanpa pembayaran online.', ratio: 0, isUnpaidOnLocation: true },
    ],
    supportsShipping: false,
    postPaymentFeature: 'queue_ticket',
  },

  // === KATEGORI 9: EDUCATION & LEARNING ===
  'kursus-online': {
    slug: 'kursus-online',
    checkoutTitle: 'Enrollment Kursus LMS — SKILLUP Academy',
    ctaLabel: 'Enroll Now / Complete Payment',
    payNowButtonLabel: 'Complete Payment & Aktivasi Kelas',
    receiptTitle: 'Course Enrollment Invoice & Access Pass',
    allowedMethods: ['qris', 'virtual_account', 'ewallet', 'card', 'bank_transfer'],
    paymentPlans: [{ id: 'full', label: 'Akses Penuh Seumur Hidup (100%)', description: 'Materi video, kuis & sertifikat langsung aktif setelah pembayaran simulasi berhasil.', ratio: 1 }],
    supportsShipping: false,
    vouchers: [{ code: 'SKILL20', label: 'Beasiswa Diskon 20%', discountType: 'percent', value: 20 }],
    postPaymentFeature: 'lms_unlock',
  },
  'kursus-bahasa': {
    slug: 'kursus-bahasa',
    checkoutTitle: 'Pendaftaran Program Kelas — GLOBAL Learning',
    ctaLabel: 'Enroll Now / Complete Payment',
    payNowButtonLabel: 'Konfirmasi & Bayar Pendaftaran',
    receiptTitle: 'Class Enrollment & Schedule Receipt',
    allowedMethods: ['virtual_account', 'qris', 'ewallet', 'bank_transfer'],
    paymentPlans: [
      { id: 'dp', label: 'DP Pendaftaran Batch (30%)', description: 'Mengunci kursi kelas, pelunasan sebelum hari pertama.', ratio: 0.3 },
      { id: 'full', label: 'Pembayaran Penuh Program', description: 'Termasuk modul cetak/digital dan akses placement.', ratio: 1 },
    ],
    supportsShipping: false,
    postPaymentFeature: 'itinerary_pass',
  },

  // === KATEGORI 10: EVENT & VENUE ===
  'wedding-organizer': {
    slug: 'wedding-organizer',
    checkoutTitle: 'Konsultasi & Simulasi Booking Fee — EVERAFTER Wedding',
    ctaLabel: 'Lock Date / Pay Booking Fee',
    payNowButtonLabel: 'Konfirmasi Tanggal & Booking Fee',
    receiptTitle: 'Wedding Date Lock & Consultation Confirmation',
    allowedMethods: ['virtual_account', 'bank_transfer', 'card', 'pay_on_location'],
    payOnLocationLabel: 'Konsultasi Awal Dulu (Belum Bayar)',
    payOnLocationNote: 'Jadwalkan pertemuan dengan Wedding Planner kami terlebih dahulu sebelum menentukan DP.',
    paymentPlans: [
      { id: 'booking_fee', label: 'Booking Fee Kunci Tanggal (Rp 10.000.000)', description: 'Mengunci tanggal acara & tim WO pilihan Anda.', fixedAmount: 10000000 },
      { id: 'dp', label: 'DP Tahap 1 Paket Wedding (20%)', description: 'Memulai blokir venue, dekorasi, dan catering.', ratio: 0.2 },
      { id: 'survey_only', label: 'Konsultasi Awal Gratis (Rp 0)', description: 'Diskusi konsep & revisi anggaran tanpa biaya.', fixedAmount: 0, isUnpaidOnLocation: true },
    ],
    supportsShipping: false,
    postPaymentFeature: 'payment_schedule',
  },
  'event-venue': {
    slug: 'event-venue',
    checkoutTitle: 'Reservasi Ruang Acara Korporat — GRAND HALL',
    ctaLabel: 'Reserve Venue / Pay Deposit',
    payNowButtonLabel: 'Reserve Venue & Bayar',
    receiptTitle: 'Corporate Event Venue Invoice',
    allowedMethods: ['virtual_account', 'bank_transfer', 'card', 'qris'],
    paymentPlans: [
      { id: 'dp', label: 'Deposit Reservasi Ruang (30%)', description: 'Mengunci hall & konfigurasi layout, pelunasan H-7.', ratio: 0.3 },
      { id: 'full', label: 'Pembayaran Penuh Korporat (100%)', description: 'Langsung terbit Banquet Event Order (BEO) & invoice.', ratio: 1 },
    ],
    supportsShipping: false,
    taxLabel: 'PPN Korporat (11%)',
    taxRate: 0.11,
    postPaymentFeature: 'payment_schedule',
  },
};

export function getIndustryPaymentProfile(slug: string): DemoIndustryPaymentProfile {
  return INDUSTRY_PAYMENT_PROFILES[slug] || INDUSTRY_PAYMENT_PROFILES['toko-baju'];
}

export function calculateCheckoutPricing(params: {
  profile: DemoIndustryPaymentProfile;
  baseSubtotal: number;
  planId: PaymentPlanId;
  shippingId?: string;
  voucherCode?: string;
}): PricingBreakdown {
  const { profile, baseSubtotal, planId, shippingId, voucherCode } = params;
  const subtotal = Math.max(0, Math.round(baseSubtotal));

  // Voucher discount
  let discount = 0;
  let voucherApplied: string | undefined;
  if (voucherCode && profile.vouchers) {
    const clean = voucherCode.trim().toUpperCase();
    const matched = profile.vouchers.find((v) => v.code.toUpperCase() === clean);
    if (matched && (!matched.minSubtotal || subtotal >= matched.minSubtotal)) {
      discount =
        matched.discountType === 'percent'
          ? Math.round(subtotal * (matched.value / 100))
          : Math.min(subtotal, matched.value);
      voucherApplied = `${matched.code} (${matched.label})`;
    }
  }

  // Shipping cost
  let shippingCost = 0;
  if (profile.supportsShipping && profile.shippingOptions && profile.shippingOptions.length > 0) {
    const ship =
      profile.shippingOptions.find((s) => s.id === shippingId) || profile.shippingOptions[0];
    shippingCost = ship.cost;
  }

  const taxableBase = Math.max(0, subtotal - discount);
  const taxAmount = profile.taxRate ? Math.round(taxableBase * profile.taxRate) : 0;
  const serviceFee = profile.serviceFeeAmount || 0;
  const depositAmount = profile.depositAmount || 0;

  const grossTotal = taxableBase + shippingCost + taxAmount + serviceFee + depositAmount;

  const selectedPlan =
    profile.paymentPlans.find((p) => p.id === planId) || profile.paymentPlans[0];

  let payableNow = grossTotal;
  if (selectedPlan.isUnpaidOnLocation) {
    payableNow = 0;
  } else if (typeof selectedPlan.fixedAmount === 'number') {
    payableNow = selectedPlan.fixedAmount;
  } else if (typeof selectedPlan.ratio === 'number') {
    const rentalNet = Math.max(0, grossTotal - depositAmount);
    payableNow = Math.round(rentalNet * selectedPlan.ratio) + (selectedPlan.ratio > 0 ? depositAmount : 0);
  }

  const remainingBalance = Math.max(0, grossTotal - payableNow);

  return {
    subtotal,
    discount,
    voucherApplied,
    shippingCost,
    taxAmount,
    taxLabel: profile.taxLabel,
    serviceFee,
    serviceFeeLabel: profile.serviceFeeLabel,
    depositAmount,
    depositLabel: profile.depositLabel,
    grossTotal,
    payableNow,
    remainingBalance,
    selectedPlan,
  };
}

export function generatePaymentSchedule(grossTotal: number, paidNow: number): {
  stage: string;
  dueNote: string;
  amount: number;
  status: string;
}[] {
  const remaining = Math.max(0, grossTotal - paidNow);
  if (remaining <= 0) {
    return [
      { stage: 'Pelunasan Penuh', dueNote: 'Dibayar saat konfirmasi', amount: paidNow, status: 'Lunas (Simulasi)' },
    ];
  }
  const stage2 = Math.round(remaining * 0.4);
  const stage3 = Math.max(0, remaining - stage2);
  return [
    { stage: 'Tahap 1 — Booking Fee / Uang Muka', dueNote: 'Saat konfirmasi hari ini', amount: paidNow, status: 'Lunas (Simulasi)' },
    { stage: 'Tahap 2 — Termin Persiapan / Persetujuan', dueNote: '30 Hari setelah konfirmasi', amount: stage2, status: 'Terjadwal' },
    { stage: 'Tahap 3 — Pelunasan Akhir', dueNote: 'H-7 Acara / Serah Terima Unit', amount: stage3, status: 'Terjadwal' },
  ];
}
