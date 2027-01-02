export interface MobileAppShowcaseItem {
  id: 'tumpanggo' | 'marketplace-app' | 'smartpos';
  demoCode: string;
  slug: string;
  name: string;
  subtitle: string;
  categoryLabel: string;
  shortDescription: string;
  thumbnail: string;
  accentColor: string;
  highlights: string[];
  platformLabel: string;
}

export const MOBILE_APP_IMAGES = {
  tumpanggoShowcase: '/images/demo/mobile/tumpanggo_app_showcase_1797130702453.jpg',
  marketplaceShowcase: '/images/demo/mobile/marketplace_app_showcase_1797130703584.jpg',
  tumpangFood: '/images/demo/mobile/tumpang_food_culinary_1797130704154.jpg',
  tumpangNiaga: '/images/demo/mobile/tumpang_niaga_umkm_1797130705960.jpg',
  smartposShowcase: '/images/demo/mobile/smartpos_app_showcase.jpg',
  smartposCoffee: '/images/demo/smartpos/coffee.jpg',
  smartposMatcha: '/images/demo/smartpos/matcha.jpg',
  smartposCroissant: '/images/demo/smartpos/croissant.jpg',
} as const;

export const MOBILE_APP_SHOWCASE_ITEMS: MobileAppShowcaseItem[] = [
  {
    id: 'tumpanggo',
    demoCode: 'DEMO026',
    slug: 'tumpanggo',
    name: 'TumpangGo — Local Business Super App',
    subtitle: 'Satu Ekosistem Lokal: Tumpang Food, Tumpang Pay & Tumpang Niaga',
    categoryLabel: 'Local Super App · Food, PPOB & UMKM',
    shortDescription:
      'Konsep super-app daerah yang menyatukan pemesanan kuliner lokal, pembayaran PPOB harian (pulsa, paket data, token listrik, tagihan), serta marketplace produk UMKM dalam satu saldo dan riwayat terpadu.',
    thumbnail: MOBILE_APP_IMAGES.tumpanggoShowcase,
    accentColor: '#047857',
    platformLabel: 'Android & iOS Concept',
    highlights: [
      'Tumpang Food: Pesan makanan UMKM, keranjang, checkout & tracking status',
      'Tumpang Pay: PPOB pulsa, paket data, token PLN & pembayaran tagihan',
      'Tumpang Niaga: Marketplace UMKM, profil penjual & pengelolaan pesanan',
    ],
  },
  {
    id: 'marketplace-app',
    demoCode: 'DEMO027',
    slug: 'marketplace-app',
    name: 'Marketplace & E-Commerce Application',
    subtitle: 'Aplikasi Pembeli, Dashboard Penjual & Dashboard Admin Terintegrasi',
    categoryLabel: 'Multi-Vendor Marketplace · Mobile Commerce',
    shortDescription:
      'Aplikasi e-commerce multi-toko modern lengkap dengan beranda katalog, pencarian pintar, detail produk, keranjang, checkout, simulasi pembayaran, pelacakan pesanan, hingga panel Penjual dan Admin.',
    thumbnail: MOBILE_APP_IMAGES.marketplaceShowcase,
    accentColor: '#2563EB',
    platformLabel: 'Android & iOS + Seller/Admin Panel',
    highlights: [
      'Aplikasi Pembeli: Beranda, kategori, pencarian, detail, keranjang & checkout',
      'Dashboard Penjual: Tambah produk, kelola stok & proses pesanan masuk',
      'Dashboard Admin: Verifikasi toko, monitoring transaksi & komisi platform',
    ],
  },
  {
    id: 'smartpos',
    demoCode: 'DEMO028',
    slug: 'smartpos',
    name: 'SMARTPOS — Digital Point of Sale & Accounting System',
    subtitle: 'Kasir POS, Inventori, Multi-Merchant & Akuntansi Double-Entry dalam Satu Kode Demo',
    categoryLabel: 'Business Management · POS & Accounting',
    shortDescription:
      'Sistem Point of Sale & akuntansi double-entry terintegrasi untuk bisnis ritel, F&B, dan multi-cabang. Dilengkapi kasir cepat, kontrol stok & opname, jurnal otomatis, laporan laba rugi/neraca, manajemen merchant & role pengguna dalam satu kode akses demo untuk Website dan APK Android.',
    thumbnail: MOBILE_APP_IMAGES.smartposShowcase,
    accentColor: '#176B50',
    platformLabel: 'Web Demo & Android APK Ready',
    highlights: [
      'POS Kasir & Riwayat Transaksi: Checkout Tunai/QRIS/Debit, struk & void otomatis balik jurnal',
      'Produk, Inventori & Opname: Stok masuk/keluar, peringatan menipis & kartu mutasi real-time',
      'Akuntansi Double-Entry: Jurnal umum otomatis seimbang, buku besar, laba rugi & neraca',
    ],
  },
];

// ============================================================================
// TUMPANGGO SUPER APP MOCK DATA
// ============================================================================

export interface TumpangFoodMenuItem {
  id: string;
  merchantId: string;
  name: string;
  description: string;
  price: number;
  category: string;
  popular?: boolean;
}

export interface TumpangFoodMerchant {
  id: string;
  name: string;
  category: string;
  area: string;
  rating: number;
  deliveryMin: string;
  deliveryFee: number;
  image: string;
  tagline: string;
  menu: TumpangFoodMenuItem[];
}

export const TUMPANG_FOOD_MERCHANTS: TumpangFoodMerchant[] = [
  {
    id: 'tf-bakso',
    name: 'Warung Bakso Cak Slamet',
    category: 'Bakso & Mie',
    area: 'Jl. Raya Tumpang · 0.8 km',
    rating: 4.9,
    deliveryMin: '15–22 mnt',
    deliveryFee: 5000,
    image: MOBILE_APP_IMAGES.tumpangFood,
    tagline: 'Bakso urat daging sapi asli & kuah kaldu tulang sejak 2008',
    menu: [
      {
        id: 'tf-m1',
        merchantId: 'tf-bakso',
        name: 'Bakso Komplit Urat & Telur',
        description: 'Bakso urat jumbo, 2 bakso halus, tahu isi, siomay, mie kuning & bihun.',
        price: 22000,
        category: 'Menu Utama',
        popular: true,
      },
      {
        id: 'tf-m2',
        merchantId: 'tf-bakso',
        name: 'Bakso Mercon Cabai Rawit',
        description: 'Isian cabai rawit segar dengan kuah kaldu gurih hangat.',
        price: 24000,
        category: 'Menu Utama',
        popular: true,
      },
      {
        id: 'tf-m3',
        merchantId: 'tf-bakso',
        name: 'Mie Ayam Bakso Pangsit',
        description: 'Mie kenyal racikan sendiri, topping ayam kecap & pangsit renyah.',
        price: 19000,
        category: 'Mie',
      },
      {
        id: 'tf-m4',
        merchantId: 'tf-bakso',
        name: 'Es Teh Manis Melati',
        description: 'Teh tubruk lokal dengan gula tebu asli.',
        price: 6000,
        category: 'Minuman',
      },
    ],
  },
  {
    id: 'tf-sate',
    name: 'Sate Ayam & Kelinci Pak Budi',
    category: 'Sate & Bakar',
    area: 'Alun-Alun Tumpang · 1.2 km',
    rating: 4.8,
    deliveryMin: '18–28 mnt',
    deliveryFee: 6000,
    image: MOBILE_APP_IMAGES.tumpangFood,
    tagline: 'Bumbu kacang sangrai halus dibakar dengan arang kayu kopi',
    menu: [
      {
        id: 'tf-m5',
        merchantId: 'tf-sate',
        name: 'Sate Ayam Kampung 10 Tusuk + Lontong',
        description: 'Disajikan dengan bumbu kacang kental, bawang merah & sambal kecap.',
        price: 28000,
        category: 'Sate',
        popular: true,
      },
      {
        id: 'tf-m6',
        merchantId: 'tf-sate',
        name: 'Sate Kelinci Khas Lereng Bromo',
        description: '10 tusuk daging empuk marinasi rempah tradisional.',
        price: 34000,
        category: 'Sate',
        popular: true,
      },
      {
        id: 'tf-m7',
        merchantId: 'tf-sate',
        name: 'Gule Kambing Kuah Rempah',
        description: 'Porsi hangat cocok disantap bersama nasi putih atau lontong.',
        price: 32000,
        category: 'Kuah',
      },
    ],
  },
  {
    id: 'tf-kopi',
    name: 'Kedai Kopi Lereng Semeru',
    category: 'Kopi & Minuman',
    area: 'Jl. Malangsuko · 1.5 km',
    rating: 4.9,
    deliveryMin: '12–20 mnt',
    deliveryFee: 5000,
    image: MOBILE_APP_IMAGES.tumpanggoShowcase,
    tagline: 'Single origin Arabica lereng Bromo-Semeru & camilan hangat',
    menu: [
      {
        id: 'tf-m8',
        merchantId: 'tf-kopi',
        name: 'Es Kopi Susu Gula Aren Tumpang',
        description: 'Espresso Arabica lokal, susu segar & gula aren organik.',
        price: 18000,
        category: 'Kopi',
        popular: true,
      },
      {
        id: 'tf-m9',
        merchantId: 'tf-kopi',
        name: 'Manual Brew V60 Arabica Semeru',
        description: 'Notes citrus, caramel, dan herbal ringan.',
        price: 22000,
        category: 'Kopi',
      },
      {
        id: 'tf-m10',
        merchantId: 'tf-kopi',
        name: 'Pisang Goreng Krispi Keju Aren',
        description: 'Pisang kepok matang goreng renyah topping parutan keju.',
        price: 16000,
        category: 'Camilan',
      },
    ],
  },
  {
    id: 'tf-pecel',
    name: 'Nasi Pecel & Rawon Mbak Rini',
    category: 'Masakan Rumahan',
    area: 'Pasar Tumpang · 0.6 km',
    rating: 4.7,
    deliveryMin: '10–18 mnt',
    deliveryFee: 4000,
    image: MOBILE_APP_IMAGES.tumpangFood,
    tagline: 'Sarapan & makan siang khas Jawa Timur dengan peyek kacang renyah',
    menu: [
      {
        id: 'tf-m11',
        merchantId: 'tf-pecel',
        name: 'Nasi Pecel Empal Daging + Peyek',
        description: 'Sayuran segar, bumbu pecel sangrai, empal serundeng & peyek kacang.',
        price: 25000,
        category: 'Nasi',
        popular: true,
      },
      {
        id: 'tf-m12',
        merchantId: 'tf-pecel',
        name: 'Nasi Rawon Daging Sapi',
        description: 'Kuah kluwek pekat gurih dengan tauge pendek, telur asin & sambal terasi.',
        price: 27000,
        category: 'Nasi',
      },
    ],
  },
];

export interface PpobOption {
  id: string;
  serviceType: 'pulsa' | 'data' | 'pln' | 'tagihan';
  title: string;
  subtitle: string;
  price: number;
  adminFee: number;
}

export const TUMPANG_PAY_OPTIONS: PpobOption[] = [
  // Pulsa
  { id: 'pp-p1', serviceType: 'pulsa', title: 'Pulsa 15.000', subtitle: 'Masa aktif +15 hari', price: 16500, adminFee: 0 },
  { id: 'pp-p2', serviceType: 'pulsa', title: 'Pulsa 25.000', subtitle: 'Masa aktif +30 hari', price: 26500, adminFee: 0 },
  { id: 'pp-p3', serviceType: 'pulsa', title: 'Pulsa 50.000', subtitle: 'Masa aktif +45 hari', price: 51000, adminFee: 0 },
  { id: 'pp-p4', serviceType: 'pulsa', title: 'Pulsa 100.000', subtitle: 'Masa aktif +60 hari', price: 100500, adminFee: 0 },
  // Paket Data
  { id: 'pp-d1', serviceType: 'data', title: 'Kuota Harian 5 GB / 7 Hari', subtitle: 'Semua jaringan 4G/5G', price: 24000, adminFee: 0 },
  { id: 'pp-d2', serviceType: 'data', title: 'Combo Bulanan 18 GB / 30 Hari', subtitle: 'Utama 15 GB + Lokal 3 GB', price: 58000, adminFee: 0 },
  { id: 'pp-d3', serviceType: 'data', title: 'Unlimited Bisnis 45 GB / 30 Hari', subtitle: 'Bebas akses aplikasi kerja', price: 98000, adminFee: 0 },
  // Token Listrik PLN
  { id: 'pp-l1', serviceType: 'pln', title: 'Token PLN 20.000', subtitle: 'Estimasi ~13,5 kWh (Prabayar)', price: 20000, adminFee: 2500 },
  { id: 'pp-l2', serviceType: 'pln', title: 'Token PLN 50.000', subtitle: 'Estimasi ~33,8 kWh (Prabayar)', price: 50000, adminFee: 2500 },
  { id: 'pp-l3', serviceType: 'pln', title: 'Token PLN 100.000', subtitle: 'Estimasi ~67,7 kWh (Prabayar)', price: 100000, adminFee: 2500 },
  { id: 'pp-l4', serviceType: 'pln', title: 'Token PLN 200.000', subtitle: 'Estimasi ~135,5 kWh (Prabayar)', price: 200000, adminFee: 2500 },
  // Pembayaran Tagihan
  { id: 'pp-t1', serviceType: 'tagihan', title: 'PDAM Tirta Kanjuruhan Malang', subtitle: 'Tagihan Air Bulanan · Periode Berjalan', price: 78500, adminFee: 2500 },
  { id: 'pp-t2', serviceType: 'tagihan', title: 'BPJS Kesehatan Keluarga', subtitle: 'Iuran 3 Peserta · Kelas 2', price: 150000, adminFee: 2500 },
  { id: 'pp-t3', serviceType: 'tagihan', title: 'Internet Fiber Rumah / UMKM', subtitle: 'Paket 50 Mbps · Bulanan', price: 285000, adminFee: 2500 },
];

export interface TumpangNiagaSeller {
  id: string;
  name: string;
  owner: string;
  location: string;
  rating: number;
  productsCount: number;
  joinedYear: string;
  description: string;
}

export interface TumpangNiagaProduct {
  id: string;
  sellerId: string;
  name: string;
  category: 'Camilan Lokal' | 'Sambal & Bumbu' | 'Madu & Minuman' | 'Kue & Oleh-Oleh';
  price: number;
  weight: string;
  stock: number;
  rating: number;
  soldCount: number;
  image: string;
  description: string;
  variants: string[];
}

export const TUMPANG_NIAGA_SELLERS: TumpangNiagaSeller[] = [
  {
    id: 'umkm-1',
    name: 'Dapur Oleh-Oleh Sari Apel Tumpang',
    owner: 'Ibu Ratna Dewi',
    location: 'Desa Pandanajeng, Tumpang',
    rating: 4.9,
    productsCount: 14,
    joinedYear: '2022',
    description: 'UMKM pengolahan hasil kebun apel dan buah dataran tinggi Malang tanpa pengawet buatan.',
  },
  {
    id: 'umkm-2',
    name: 'Sambal Rumahan Bu Sari',
    owner: 'Ibu Sari Wijayanti',
    location: 'Jl. Kebonsari, Tumpang',
    rating: 4.8,
    productsCount: 9,
    joinedYear: '2023',
    description: 'Spesialis sambal botolan rumahan dengan cabai petani lokal dan kemasan kaca higienis.',
  },
  {
    id: 'umkm-3',
    name: 'Roastery & Madu Lereng Bromo',
    owner: 'Pak Hendra Wijaya',
    location: 'Gubugklakah, Tumpang',
    rating: 4.9,
    productsCount: 11,
    joinedYear: '2021',
    description: 'Kemitraan petani kopi Arabica dan peternak lebah madu hutan kawasan penyangga Bromo.',
  },
];

export const TUMPANG_NIAGA_PRODUCTS: TumpangNiagaProduct[] = [
  {
    id: 'tn-1',
    sellerId: 'umkm-1',
    name: 'Keripik Apel Manalagi Vakum 150g',
    category: 'Camilan Lokal',
    price: 26000,
    weight: '150 gram',
    stock: 42,
    rating: 4.9,
    soldCount: 318,
    image: MOBILE_APP_IMAGES.tumpangNiaga,
    description:
      'Dibuat dari apel Manalagi pilihan menggunakan metode vacuum frying sehingga tetap renyah, manis alami, dan rendah minyak.',
    variants: ['Original 150g', 'Family Pack 300g'],
  },
  {
    id: 'tn-2',
    sellerId: 'umkm-2',
    name: 'Sambal Bawang & Cumi Asin Botol Kaca',
    category: 'Sambal & Bumbu',
    price: 32000,
    weight: '180 gram',
    stock: 28,
    rating: 4.9,
    soldCount: 410,
    image: MOBILE_APP_IMAGES.tumpangNiaga,
    description:
      'Dimasak perlahan dengan bawang merah brebes, cabai rawit segar, dan potongan cumi asin pilihan. Tahan 3 minggu suhu ruang.',
    variants: ['Pedas Sedang', 'Ekstra Pedas'],
  },
  {
    id: 'tn-3',
    sellerId: 'umkm-3',
    name: 'Madu Hutan Murni Lereng Semeru 250ml',
    category: 'Madu & Minuman',
    price: 78000,
    weight: '250 ml',
    stock: 19,
    rating: 5.0,
    soldCount: 205,
    image: MOBILE_APP_IMAGES.tumpangNiaga,
    description:
      'Madu raw nektar multiflora dipanen langsung oleh kelompok tani hutan kawasan Tumpang–Gubugklakah.',
    variants: ['Botol 250ml', 'Botol 500ml'],
  },
  {
    id: 'tn-4',
    sellerId: 'umkm-3',
    name: 'Kopi Arabica Highland Roast 200g',
    category: 'Madu & Minuman',
    price: 68000,
    weight: '200 gram',
    stock: 34,
    rating: 4.8,
    soldCount: 164,
    image: MOBILE_APP_IMAGES.tumpanggoShowcase,
    description:
      'Biji kopi Arabica petik merah ketinggian 1.350 mdpl, medium roast dengan aroma floral dan cokelat lembut.',
    variants: ['Whole Bean', 'Giling Medium', 'Giling Halus'],
  },
  {
    id: 'tn-5',
    sellerId: 'umkm-1',
    name: 'Strudel Apel & Kue Kering Oleh-Oleh',
    category: 'Kue & Oleh-Oleh',
    price: 54000,
    weight: '420 gram',
    stock: 15,
    rating: 4.8,
    soldCount: 142,
    image: MOBILE_APP_IMAGES.tumpangNiaga,
    description:
      'Pastry berlapis renyah berisi selai apel segar, kismis, dan kayu manis. Dipanggang fresh setiap pagi.',
    variants: ['Apel Kayu Manis', 'Apel Keju'],
  },
  {
    id: 'tn-6',
    sellerId: 'umkm-2',
    name: 'Abon Sapi Asli Kemasan Resealable',
    category: 'Sambal & Bumbu',
    price: 45000,
    weight: '120 gram',
    stock: 23,
    rating: 4.9,
    soldCount: 189,
    image: MOBILE_APP_IMAGES.tumpangNiaga,
    description:
      '100% serat daging sapi pilihan dengan bumbu rempah Nusantara, praktis untuk lauk keluarga dan bekal perjalanan.',
    variants: ['Gurih Manis', 'Pedas Rempah'],
  },
];

// ============================================================================
// MARKETPLACE & E-COMMERCE APPLICATION MOCK DATA
// ============================================================================

export type MarketplaceCategoryId =
  | 'Semua'
  | 'Elektronik'
  | 'Fashion'
  | 'Rumah Tangga'
  | 'Aksesoris Kerja'
  | 'Kesehatan';

export interface MarketplaceStore {
  id: string;
  name: string;
  city: string;
  rating: number;
  verified: boolean;
  status: 'Aktif' | 'Menunggu Verifikasi' | 'Ditangguhkan';
  joinedDate: string;
  productsCount: number;
}

export interface MarketplaceProduct {
  id: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  name: string;
  category: Exclude<MarketplaceCategoryId, 'Semua'>;
  price: number;
  originalPrice?: number;
  rating: number;
  sold: number;
  stock: number;
  image: string;
  variants: string[];
  description: string;
  specs: string[];
  active: boolean;
}

export const INITIAL_MARKETPLACE_STORES: MarketplaceStore[] = [
  {
    id: 'st-1',
    name: 'Karya Audio Official',
    city: 'Jakarta Selatan',
    rating: 4.9,
    verified: true,
    status: 'Aktif',
    joinedDate: 'Jan 2025',
    productsCount: 24,
  },
  {
    id: 'st-2',
    name: 'Atelier Kulit Nusantara',
    city: 'Bandung',
    rating: 4.8,
    verified: true,
    status: 'Aktif',
    joinedDate: 'Mar 2025',
    productsCount: 18,
  },
  {
    id: 'st-3',
    name: 'Ruang Teduh Homeware',
    city: 'Surabaya',
    rating: 4.9,
    verified: true,
    status: 'Aktif',
    joinedDate: 'Mei 2025',
    productsCount: 31,
  },
  {
    id: 'st-4',
    name: 'Nusa Wellness Studio',
    city: 'Yogyakarta',
    rating: 4.7,
    verified: false,
    status: 'Menunggu Verifikasi',
    joinedDate: 'Des 2025',
    productsCount: 8,
  },
];

export const INITIAL_MARKETPLACE_PRODUCTS: MarketplaceProduct[] = [
  {
    id: 'mp-1',
    storeId: 'st-1',
    storeName: 'Karya Audio Official',
    storeCity: 'Jakarta Selatan',
    name: 'Studio ANC Wireless Headphone Matte Black',
    category: 'Elektronik',
    price: 1290000,
    originalPrice: 1590000,
    rating: 4.9,
    sold: 428,
    stock: 26,
    image: MOBILE_APP_IMAGES.marketplaceShowcase,
    variants: ['Matte Black', 'Warm Silver'],
    description:
      'Headphone nirkabel dengan Active Noise Cancellation hingga 42dB, daya tahan baterai 40 jam, serta earcup memory foam ergonomis untuk kerja maupun perjalanan.',
    specs: ['Bluetooth 5.3 Multipoint', 'Baterai hingga 40 Jam', 'USB-C Fast Charge 10 mnt = 5 jam'],
    active: true,
  },
  {
    id: 'mp-2',
    storeId: 'st-2',
    storeName: 'Atelier Kulit Nusantara',
    storeCity: 'Bandung',
    name: 'Structured Full-Grain Leather Work Tote',
    category: 'Fashion',
    price: 895000,
    originalPrice: 1050000,
    rating: 4.9,
    sold: 215,
    stock: 14,
    image: MOBILE_APP_IMAGES.marketplaceShowcase,
    variants: ['Obsidian Black', 'Espresso Brown'],
    description:
      'Tas kerja kulit sapi full-grain berstruktur kokoh dengan kompartemen laptop 14 inci berlapis suede lembut dan pengait logam tahan karat.',
    specs: ['Muat Laptop 14 inci', 'Kulit Sapi Full-Grain', 'Garansi Jahitan 1 Tahun'],
    active: true,
  },
  {
    id: 'mp-3',
    storeId: 'st-3',
    storeName: 'Ruang Teduh Homeware',
    storeCity: 'Surabaya',
    name: 'Handcrafted Speckled Stoneware Mug Set (2 pcs)',
    category: 'Rumah Tangga',
    price: 185000,
    rating: 4.8,
    sold: 612,
    stock: 48,
    image: MOBILE_APP_IMAGES.marketplaceShowcase,
    variants: ['Oatmeal Speckled', 'Slate Grey'],
    description:
      'Cangkir keramik stoneware bakaran suhu tinggi dengan tekstur organik hangat. Aman untuk microwave dan mesin pencuci piring.',
    specs: ['Kapasitas 320 ml', 'Food-Grade Glaze', 'Box Kemasan Anti-Pecah'],
    active: true,
  },
  {
    id: 'mp-4',
    storeId: 'st-1',
    storeName: 'Karya Audio Official',
    storeCity: 'Jakarta Selatan',
    name: 'Minimalist Magnetic Desk Stand & Charger 3-in-1',
    category: 'Aksesoris Kerja',
    price: 540000,
    originalPrice: 620000,
    rating: 4.9,
    sold: 304,
    stock: 33,
    image: MOBILE_APP_IMAGES.marketplaceShowcase,
    variants: ['Space Grey', 'Chalk White'],
    description:
      'Dudukan pengisi daya magnetik berbahan aluminium CNC untuk smartphone, earbud, dan smartwatch dalam satu meja kerja rapi.',
    specs: ['Output Fast Wireless 15W', 'Material Aluminium CNC', 'Termasuk Adaptor 30W'],
    active: true,
  },
  {
    id: 'mp-5',
    storeId: 'st-3',
    storeName: 'Ruang Teduh Homeware',
    storeCity: 'Surabaya',
    name: 'Aromatherapy Ultrasonic Diffuser Travertine',
    category: 'Kesehatan',
    price: 365000,
    rating: 4.8,
    sold: 179,
    stock: 22,
    image: MOBILE_APP_IMAGES.tumpangNiaga,
    variants: ['Warm Travertine', 'Charcoal'],
    description:
      'Diffuser ultrasonik senyap dengan bodi batu keramik natural dan fitur auto shut-off untuk ruang kerja atau kamar tidur.',
    specs: ['Tangki 220 ml', 'Operasi Senyap < 24dB', 'Timer 1 / 3 / 6 Jam'],
    active: true,
  },
  {
    id: 'mp-6',
    storeId: 'st-2',
    storeName: 'Atelier Kulit Nusantara',
    storeCity: 'Bandung',
    name: 'Executive Tech Organizer Pouch Water-Repellent',
    category: 'Aksesoris Kerja',
    price: 275000,
    rating: 4.9,
    sold: 389,
    stock: 41,
    image: MOBILE_APP_IMAGES.marketplaceShowcase,
    variants: ['Slate Black', 'Navy Deep'],
    description:
      'Pouch organizer kabel, charger, SSD, dan powerbank dengan 7 kompartemen elastis serta resleting YKK tahan cipratan air.',
    specs: ['Kain Ballistic Nylon', '7 Slot Organizer', 'Resleting YKK Original'],
    active: true,
  },
];

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
