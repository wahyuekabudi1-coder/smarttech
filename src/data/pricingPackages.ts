export type PricingTierId = 'essential' | 'professional' | 'business' | 'enterprise';
export type MobileAppTierId =
  | 'mobile-starter'
  | 'mobile-professional'
  | 'mobile-enterprise-pro'
  | 'mobile-enterprise-custom';
export type MobilePlatformOption = 'Android' | 'iOS' | 'Android + iOS';
export type DigitalMarketingTierId = 'dm-starter' | 'dm-professional' | 'dm-business' | 'dm-enterprise';

export interface PricingAddOn {
  name: string;
  price: string;
}

export interface PricingPackageConfig {
  id: PricingTierId;
  serviceCategory: 'website-development';
  billingPeriod: 'one-time';
  order: number;
  label: string;
  name: string;
  startingPrice: number;
  priceDisplay: string;
  description: string;
  category: 'website' | 'ecommerce' | 'webapp' | 'marketplace';
  serviceInterestLabel: string;
  budgetOption: string;
  isPopular: boolean;
  isActive: boolean;
  badgeLabel?: string;
  ctaLabel: string;
  consultationActionLabel: string;
  requestType: 'Minta Penawaran Harga' | 'Konsultasi Proyek';
  timeline: string;
  idealFor: string;
  commercialNote?: string;
  highlights: string[];
  allFeatures: string[];
  serviceBoundaries: string[];
  deliverables: string[];
  addOns: PricingAddOn[];
  relevantDemoSlugs: string[];
}

export interface DigitalMarketingPackageConfig {
  id: DigitalMarketingTierId;
  serviceCategory: 'digital-marketing';
  subcategory: 'Google Ads Management';
  order: number;
  name: string;
  startingPrice: number;
  priceDisplay: string;
  billingPeriod: string;
  campaignQuota: string;
  description: string;
  managementFeeLabel: string;
  adBudgetNotice: string;
  isPopular: boolean;
  isActive: boolean;
  badgeLabel?: string;
  ctaLabel: string;
  requestType: 'Minta Penawaran Harga' | 'Konsultasi Proyek';
  budgetOption: string;
  features: string[];
}

export interface PricingComparisonRow {
  category: string;
  feature: string;
  essential: string;
  professional: string;
  business: string;
  enterprise: string;
}

export interface CommercialTermItem {
  title: string;
  detail: string;
}

export interface MobilePlatformPriceEntry {
  price: number | null;
  display: string;
}

export interface MobileAppPackageConfig {
  id: MobileAppTierId;
  serviceCategory: 'mobile-application';
  order: number;
  name: string;
  shortName: string;
  defaultPlatform: MobilePlatformOption;
  startingPrice: number;
  priceDisplay: string;
  billingPeriod: 'one-time';
  platformPrices: Record<MobilePlatformOption, MobilePlatformPriceEntry>;
  description: string;
  features: string[];
  isPopular: boolean;
  badgeLabel?: string;
  isActive: boolean;
  ctaLabel: string;
  requestType: 'Minta Penawaran Harga' | 'Konsultasi Proyek';
  budgetOption: string;
  commercialNote?: string;
}

export interface MobileProcessStep {
  number: string;
  title: string;
  description: string;
  icon: string;
}

export interface MobileOptionalService {
  name: string;
  price: string;
  category: 'Maintenance' | 'Enhancement' | 'Deployment';
  note: string;
}

export interface SolutionGuideItem {
  title: string;
  recommendedTier: string;
  summary: string;
}

export const PRICING_DATA_VERSION = 4;

export const PRICING_PACKAGES: PricingPackageConfig[] = [
  {
    id: 'essential',
    serviceCategory: 'website-development',
    billingPeriod: 'one-time',
    order: 1,
    label: 'IDENTITAS DIGITAL',
    name: 'Essential',
    startingPrice: 2900000,
    priceDisplay: 'Rp2.900.000',
    description:
      'Website profesional untuk UMKM, bisnis kecil, dan usaha yang baru membangun identitas digital.',
    category: 'website',
    serviceInterestLabel: 'Website Company Profile',
    budgetOption: 'Di bawah Rp3 juta',
    isPopular: false,
    isActive: true,
    ctaLabel: 'Get Started',
    consultationActionLabel: 'Get Started',
    requestType: 'Konsultasi Proyek',
    timeline: '5 – 7 Hari Kerja',
    idealFor:
      'UMKM, bisnis kecil, praktisi jasa, dan usaha yang baru membangun kehadiran digital secara profesional.',
    highlights: [
      'Maksimal 5 halaman website',
      'Desain responsif desktop, tablet, dan mobile',
      'Desain sesuai identitas brand',
      'Halaman Home, About, Services, Contact & pendukung',
      'Integrasi WhatsApp, formulir kontak & Google Maps',
      'SEO On-Page dasar, SSL, deployment & 2x revisi',
    ],
    allFeatures: [
      'Maksimal 5 halaman website',
      'Desain responsif desktop, tablet, dan mobile',
      'Desain sesuai identitas brand',
      'Halaman Home, About, Services, Contact, dan halaman pendukung',
      'Integrasi WhatsApp',
      'Formulir kontak',
      'SEO On-Page dasar',
      'Google Maps jika diperlukan',
      'SSL dan konfigurasi deployment',
      '2 kali revisi desain',
    ],
    serviceBoundaries: [
      'Maksimal 5 halaman informasional statis (tidak termasuk CMS penuh, blog, atau database kustom)',
      'Belum termasuk fitur transaksi e-commerce, sistem booking otomatis, atau login pengguna',
      'Domain dan hosting bersifat terpisah agar kepemilikan penuh berada pada akun klien',
      'Batas revisi desain sebanyak 2 kali pada tahap pengembangan sesuai ruang lingkup awal',
    ],
    deliverables: [
      'Website bisnis hingga 5 halaman aktif dengan SSL (HTTPS) siap diakses publik',
      'Desain responsif rapi untuk perangkat desktop, tablet, dan mobile',
      'Formulir kontak aktif dan integrasi WhatsApp sesuai kebutuhan klien',
      'Source code penuh (100% hak milik klien) beserta konfigurasi deployment awal',
    ],
    addOns: [
      { name: 'Tambahan Halaman Konten Ekstra', price: 'Mulai Rp450.000 / hal' },
      { name: 'Copywriting Profesional Berbasis Brand', price: 'Mulai Rp750.000' },
      { name: 'Setup Email Bisnis Berbasis Domain', price: 'Mulai Rp350.000' },
      { name: 'Paket Maintenance & Backup Berkala', price: 'Mulai Rp500.000 / bln' },
    ],
    relevantDemoSlugs: ['wedding-organizer', 'klinik-gigi', 'detailing'],
  },
  {
    id: 'professional',
    serviceCategory: 'website-development',
    billingPeriod: 'one-time',
    order: 2,
    label: 'COMPANY PROFILE & KONTEN',
    name: 'Professional',
    startingPrice: 5900000,
    priceDisplay: 'Rp5.900.000',
    description:
      'Website company profile profesional untuk perusahaan dan bisnis yang membutuhkan pengelolaan konten.',
    category: 'website',
    serviceInterestLabel: 'Website Company Profile',
    budgetOption: 'Rp5–10 juta',
    isPopular: false,
    isActive: true,
    ctaLabel: 'Get Started',
    consultationActionLabel: 'Get Started',
    requestType: 'Konsultasi Proyek',
    timeline: '10 – 14 Hari Kerja',
    idealFor:
      'Perusahaan berkembang, klinik, brand F&B, lembaga kursus, dan bisnis jasa yang rutin menerbitkan konten serta menangkap leads.',
    highlights: [
      'Maksimal 10 halaman profesional sesuai brand',
      'CMS atau dashboard pengelolaan konten sederhana',
      'Blog atau artikel terstruktur',
      'Formulir leads & penyimpanan data leads',
      'SEO On-Page, Google Analytics & Search Console',
      'Integrasi WhatsApp, pelatihan dashboard & 3x revisi',
    ],
    allFeatures: [
      'Maksimal 10 halaman',
      'Desain profesional sesuai brand',
      'CMS atau dashboard pengelolaan konten sederhana',
      'Blog atau artikel',
      'Formulir leads',
      'Penyimpanan data leads',
      'SEO On-Page',
      'Google Analytics',
      'Google Search Console',
      'Integrasi WhatsApp',
      'Pelatihan penggunaan dashboard',
      '3 kali revisi desain',
    ],
    serviceBoundaries: [
      'Mencakup CMS sederhana untuk konten halaman, artikel/blog, dan pencatatan leads dasar',
      'Belum termasuk sistem transaksi e-commerce kompleks, multi-role admin, atau integrasi API kustom',
      'Biaya domain, hosting, dan layanan pihak ketiga berbayar ditanggung terpisah secara transparan',
      'Batas revisi desain sebanyak 3 kali sesuai tahapan persetujuan desain',
    ],
    deliverables: [
      'Website company profile hingga 10 halaman dengan tampilan profesional sesuai brand',
      'Dashboard CMS sederhana untuk memperbarui konten, artikel, dan melihat data leads',
      'Integrasi Google Analytics, Google Search Console, dan SEO On-Page terverifikasi',
      'Source code penuh (100% milik klien) + sesi pelatihan penggunaan dashboard',
    ],
    addOns: [
      { name: 'Dukungan Multi-Bahasa (ID / EN)', price: 'Mulai Rp1.250.000' },
      { name: 'Penulisan Konten Company Profile (5 Halaman)', price: 'Mulai Rp1.200.000' },
      { name: 'Formulir Booking Jadwal Sederhana', price: 'Mulai Rp1.800.000' },
      { name: 'Paket Maintenance & Optimasi Rutin', price: 'Mulai Rp750.000 / bln' },
    ],
    relevantDemoSlugs: ['furniture', 'kafe', 'kursus-bahasa'],
  },
  {
    id: 'business',
    serviceCategory: 'website-development',
    billingPeriod: 'one-time',
    order: 3,
    label: 'WEBSITE BISNIS OPERASIONAL',
    name: 'Business',
    startingPrice: 11900000,
    priceDisplay: 'Rp11.900.000',
    description:
      'Website bisnis dengan fitur operasional dan sistem pengelolaan sesuai kebutuhan perusahaan.',
    category: 'ecommerce',
    serviceInterestLabel: 'E-commerce Website',
    budgetOption: 'Rp10–20 juta',
    isPopular: true,
    isActive: true,
    badgeLabel: 'MOST POPULAR',
    ctaLabel: 'Discuss Your Project',
    consultationActionLabel: 'Discuss Your Project',
    requestType: 'Konsultasi Proyek',
    timeline: '21 – 35 Hari Kerja',
    idealFor:
      'Retail, restoran, hotel, bengkel, rental armada, dan bisnis jasa yang membutuhkan sistem pemesanan, database, serta dashboard admin.',
    highlights: [
      'Desain UI/UX custom, frontend & backend',
      'Database & dashboard admin operasional',
      'Manajemen produk atau layanan',
      'Sistem booking / pemesanan sederhana sesuai scope',
      'Manajemen transaksi & integrasi API sesuai kesepakatan',
      'SEO teknis, hak akses dasar, dokumentasi & pelatihan',
    ],
    allFeatures: [
      'Desain UI/UX custom',
      'Frontend dan backend',
      'Database',
      'Dashboard admin',
      'Manajemen produk atau layanan',
      'Sistem booking atau pemesanan sederhana sesuai scope',
      'Manajemen data transaksi sesuai scope',
      'Integrasi API sesuai kebutuhan dan kesepakatan',
      'SEO teknis',
      'Pengaturan hak akses dasar',
      'Dokumentasi penggunaan',
      'Pelatihan administrator',
    ],
    serviceBoundaries: [
      'Mencakup 1 alur operasional utama (produk/layanan + booking atau pemesanan sederhana) dengan hak akses dasar',
      'Integrasi API eksternal dan payment gateway dikerjakan sesuai kesepakatan ruang lingkup (bukan tanpa batas)',
      'Biaya server/VPS, domain, lisensi pihak ketiga, dan fee transaksi payment gateway ditanggung terpisah',
      'Revisi mengikuti tahapan milestone desain dan pengembangan yang disepakati pada dokumen scope',
    ],
    deliverables: [
      'Website bisnis full-stack (frontend, backend, dan database) live pada infrastruktur klien',
      'Dashboard admin untuk pengelolaan produk/layanan, pemesanan, dan data transaksi',
      'Pengaturan hak akses dasar, optimasi SEO teknis, dan integrasi API sesuai scope',
      'Source code penuh (100% hak milik), dokumentasi penggunaan & pelatihan administrator',
    ],
    addOns: [
      { name: 'Integrasi Payment Gateway / Ongkir Tambahan', price: 'Mulai Rp1.800.000' },
      { name: 'Portal Member Pelanggan & Riwayat Pesanan', price: 'Mulai Rp2.500.000' },
      { name: 'Notifikasi Transaksi Otomatis (Email / Webhook)', price: 'Mulai Rp1.800.000' },
      { name: 'Kontrak Maintenance & Monitoring Pasca Garansi', price: 'Mulai Rp1.250.000 / bln' },
    ],
    relevantDemoSlugs: ['toko-baju', 'bengkel', 'hotel-resort', 'rental-mobil', 'restoran'],
  },
  {
    id: 'enterprise',
    serviceCategory: 'website-development',
    billingPeriod: 'one-time',
    order: 4,
    label: 'SISTEM DIGITAL CUSTOM',
    name: 'Enterprise',
    startingPrice: 25000000,
    priceDisplay: 'Mulai Rp25.000.000',
    description:
      'Solusi pengembangan sistem digital custom untuk perusahaan dengan kebutuhan operasional dan integrasi yang lebih kompleks.',
    category: 'webapp',
    serviceInterestLabel: 'Custom Website / Web Application',
    budgetOption: 'Rp20–50 juta',
    isPopular: false,
    isActive: true,
    ctaLabel: 'Request Enterprise Proposal',
    consultationActionLabel: 'Request Enterprise Proposal',
    requestType: 'Minta Penawaran Harga',
    timeline: '35 – 75+ Hari Kerja (Berbasis Milestone)',
    idealFor:
      'Korporasi, developer properti, jaringan klinik, institusi pendidikan (LMS), dan perusahaan multi-divisi yang memerlukan sistem custom.',
    commercialNote: 'Harga final berdasarkan analisis kebutuhan dan quotation.',
    highlights: [
      'Analisis kebutuhan bisnis & arsitektur sistem',
      'UI/UX custom, frontend, backend & database',
      'Multi-user, role permission & admin multi-level',
      'Integrasi API & sistem eksternal perusahaan',
      'Sistem operasional, workflow, laporan & analitik',
      'Dokumentasi teknis, pelatihan & support sesuai SLA',
    ],
    allFeatures: [
      'Analisis kebutuhan bisnis',
      'Perencanaan arsitektur sistem',
      'Desain UI/UX custom',
      'Pengembangan frontend dan backend',
      'Database dan manajemen data',
      'Multi-user dan role permission',
      'Dashboard admin multi-level sesuai kebutuhan',
      'Integrasi API dan sistem eksternal',
      'Sistem operasional dan workflow bisnis',
      'Dashboard laporan dan analitik',
      'Dokumentasi teknis',
      'Pelatihan pengguna',
      'Support dan maintenance sesuai SLA',
    ],
    serviceBoundaries: [
      'Harga final berdasarkan analisis kebutuhan, kompleksitas fitur, integrasi, dan dokumen quotation resmi',
      'Pengerjaan dilakukan bertahap berbasis milestone dengan persetujuan dokumen spesifikasi (FSD/BRD)',
      'Biaya server cloud dedicated, lisensi perangkat lunak, dan integrasi pihak ketiga berbayar ditanggung terpisah',
      'Support dan maintenance jangka panjang mengikuti perjanjian tingkat layanan (SLA) yang disepakati bersama',
    ],
    deliverables: [
      'Dokumen analisis kebutuhan bisnis, arsitektur sistem, dan rancangan database',
      'Aplikasi web custom full-stack dengan hak akses multi-user & dashboard analitik',
      'Integrasi API / sistem eksternal sesuai kesepakatan teknis & laporan pengujian QA',
      'Source code penuh (100% milik klien), dokumentasi teknis, pelatihan & kontrak SLA',
    ],
    addOns: [
      { name: 'Audit Keamanan & Load Testing Skala Besar', price: 'Mulai Rp4.500.000' },
      { name: 'Integrasi ERP / Akuntansi / Sistem Legacy Khusus', price: 'Sesuai Scope' },
      { name: 'Companion Progressive Web App (PWA)', price: 'Sesuai Scope' },
      { name: 'Kontrak SLA & Dedicated Support Tahunan', price: 'Berdasarkan SLA' },
    ],
    relevantDemoSlugs: ['developer-properti', 'kursus-online', 'klinik-medis', 'event-venue'],
  },
];

// ============================================================================
// DIGITAL MARKETING PRICING — GOOGLE ADS MANAGEMENT (MANAGEMENT FEE ONLY)
// ============================================================================
export const DIGITAL_MARKETING_PACKAGES: DigitalMarketingPackageConfig[] = [
  {
    id: 'dm-starter',
    serviceCategory: 'digital-marketing',
    subcategory: 'Google Ads Management',
    order: 1,
    name: 'Starter',
    startingPrice: 1500000,
    priceDisplay: 'Rp1.500.000',
    billingPeriod: '/ bulan',
    campaignQuota: '1 Campaign',
    description:
      'For businesses starting their Google Ads journey with professional campaign management.',
    managementFeeLabel: 'Management Fee Only',
    adBudgetNotice: 'Advertising Budget Not Included',
    isPopular: false,
    isActive: true,
    ctaLabel: 'Choose Starter',
    requestType: 'Konsultasi Proyek',
    budgetOption: 'Di bawah Rp3 juta',
    features: [
      'Pengelolaan 1 Campaign Google Ads aktif',
      'Riset keyword dasar & struktur ad group terarah',
      'Pengaturan targeting lokasi, jadwal & audiens',
      'Monitoring berkala & penyaringan negative keyword',
      'Laporan performa bulanan pada akun milik klien',
    ],
  },
  {
    id: 'dm-professional',
    serviceCategory: 'digital-marketing',
    subcategory: 'Google Ads Management',
    order: 2,
    name: 'Professional',
    startingPrice: 2250000,
    priceDisplay: 'Rp2.250.000',
    billingPeriod: '/ bulan',
    campaignQuota: '2–4 Campaign',
    description:
      'For businesses that need multiple campaigns with structured management and optimization.',
    managementFeeLabel: 'Management Fee Only',
    adBudgetNotice: 'Advertising Budget Not Included',
    isPopular: false,
    isActive: true,
    ctaLabel: 'Choose Professional',
    requestType: 'Konsultasi Proyek',
    budgetOption: 'Rp3–5 juta',
    features: [
      'Pengelolaan 2–4 Campaign Google Ads aktif',
      'Struktur kampanye terpisah per produk atau layanan',
      'Optimasi keyword, ad copy & penyesuaian bidding rutin',
      'Audit search terms & evaluasi konversi berkala',
      'Laporan performa bulanan & rekomendasi optimasi',
    ],
  },
  {
    id: 'dm-business',
    serviceCategory: 'digital-marketing',
    subcategory: 'Google Ads Management',
    order: 3,
    name: 'Business',
    startingPrice: 3000000,
    priceDisplay: 'Rp3.000.000',
    billingPeriod: '/ bulan',
    campaignQuota: '5–10 Campaign',
    description:
      'For growing businesses that require coordinated management of multiple advertising campaigns.',
    managementFeeLabel: 'Management Fee Only',
    adBudgetNotice: 'Advertising Budget Not Included',
    isPopular: true,
    isActive: true,
    badgeLabel: 'MOST POPULAR',
    ctaLabel: 'Choose Business',
    requestType: 'Konsultasi Proyek',
    budgetOption: 'Rp3–5 juta',
    features: [
      'Pengelolaan 5–10 Campaign Google Ads terkoordinasi',
      'Kombinasi Search, Display, atau YouTube sesuai strategi',
      'Optimasi bidding, audiens, dan pengujian variasi iklan',
      'Evaluasi performa multi-campaign secara berkala',
      'Laporan performa terstruktur & diskusi evaluasi rutin',
    ],
  },
  {
    id: 'dm-enterprise',
    serviceCategory: 'digital-marketing',
    subcategory: 'Google Ads Management',
    order: 4,
    name: 'Enterprise',
    startingPrice: 7500000,
    priceDisplay: 'Rp7.500.000',
    billingPeriod: '/ bulan',
    campaignQuota: '11–20 Campaign',
    description:
      'For companies requiring larger-scale Google Ads campaign management.',
    managementFeeLabel: 'Management Fee Only',
    adBudgetNotice: 'Advertising Budget Not Included',
    isPopular: false,
    isActive: true,
    ctaLabel: 'Choose Enterprise',
    requestType: 'Minta Penawaran Harga',
    budgetOption: 'Rp5–10 juta',
    features: [
      'Pengelolaan 11–20 Campaign skala perusahaan',
      'Koordinasi multi-lini produk, wilayah, atau cabang bisnis',
      'Optimasi terstruktur untuk Search, Display & YouTube Ads',
      'Audit akun berkala, pelacakan konversi & evaluasi anggaran',
      'Pelaporan eksekutif rutin & koordinasi strategis terjadwal',
    ],
  },
];

export const GOOGLE_ADS_INVESTMENT_GUIDE = {
  title: 'Understanding Your Google Ads Investment',
  headlineNotice: 'Management Fee Only — Advertising Budget Not Included.',
  explanation:
    'Your advertising budget is separate from our management fee. You maintain control of your Google Ads account and pay Google directly for your advertising spend.',
  components: [
    {
      number: '01',
      title: 'Management Fee',
      detail:
        'Biaya jasa profesional bulanan yang dibayarkan klien kepada Smart Tech Digital Indonesia untuk perencanaan struktur, pengelolaan, pemantauan, optimasi, dan pelaporan kampanye Google Ads.',
    },
    {
      number: '02',
      title: 'Advertising Budget',
      detail:
        'Anggaran iklan yang dibayarkan langsung oleh klien kepada Google menggunakan akun Google Ads milik klien sendiri. Besaran anggaran iklan fleksibel sesuai strategi dan kemampuan bisnis Anda.',
    },
  ],
  excludedCostsTitle: 'Biaya yang Tidak Termasuk dalam Management Fee',
  excludedCosts: [
    'Google Ads advertising budget.',
    'Saldo atau tagihan iklan Google.',
    'Pembuatan landing page atau website.',
    'Biaya layanan pihak ketiga jika diperlukan.',
  ],
};

export const PRICING_COMPARISON_ROWS: PricingComparisonRow[] = [
  {
    category: 'Struktur & Tampilan',
    feature: 'Jumlah Halaman',
    essential: 'Maksimal 5 halaman',
    professional: 'Maksimal 10 halaman',
    business: 'Custom sesuai ruang lingkup',
    enterprise: 'Custom skala perusahaan',
  },
  {
    category: 'Struktur & Tampilan',
    feature: 'Desain UI/UX & Responsivitas',
    essential: 'Sesuai identitas brand (responsif)',
    professional: 'Profesional sesuai brand (responsif)',
    business: 'Desain UI/UX custom',
    enterprise: 'UI/UX custom + perencanaan arsitektur',
  },
  {
    category: 'Konten & Pengelolaan',
    feature: 'Pengelolaan Konten (CMS)',
    essential: 'Tidak termasuk (konten statis)',
    professional: 'CMS / dashboard konten sederhana',
    business: 'Dashboard admin + manajemen produk/layanan',
    enterprise: 'Dashboard admin multi-level',
  },
  {
    category: 'Konten & Pengelolaan',
    feature: 'Blog / Artikel',
    essential: 'Tidak termasuk',
    professional: 'Termasuk',
    business: 'Opsional sesuai ruang lingkup',
    enterprise: 'Custom sesuai kebutuhan',
  },
  {
    category: 'Sistem & Operasional',
    feature: 'Frontend, Backend & Database',
    essential: 'Frontend website',
    professional: 'Frontend + CMS & simpan leads',
    business: 'Frontend, backend & database',
    enterprise: 'Arsitektur full-stack & manajemen data',
  },
  {
    category: 'Sistem & Operasional',
    feature: 'Booking, Pemesanan & Transaksi',
    essential: 'Tidak termasuk',
    professional: 'Formulir leads & simpan data leads',
    business: 'Booking / pemesanan sederhana & data transaksi',
    enterprise: 'Sistem operasional & workflow bisnis kompleks',
  },
  {
    category: 'Sistem & Operasional',
    feature: 'Hak Akses Pengguna',
    essential: 'Tidak termasuk',
    professional: 'Admin pengelola konten',
    business: 'Pengaturan hak akses dasar',
    enterprise: 'Multi-user & role permission bertingkat',
  },
  {
    category: 'Integrasi & SEO',
    feature: 'Integrasi & API',
    essential: 'Integrasi WhatsApp & Google Maps',
    professional: 'WhatsApp, Google Analytics & Search Console',
    business: 'Integrasi API sesuai kebutuhan & kesepakatan',
    enterprise: 'Integrasi API & sistem eksternal perusahaan',
  },
  {
    category: 'Integrasi & SEO',
    feature: 'Optimasi SEO & Analitik',
    essential: 'SEO On-Page dasar + SSL',
    professional: 'SEO On-Page + Analytics & Search Console',
    business: 'SEO teknis',
    enterprise: 'SEO teknis + dashboard laporan & analitik',
  },
  {
    category: 'Pendampingan & Revisi',
    feature: 'Batas Revisi Desain',
    essential: '2 kali revisi desain',
    professional: '3 kali revisi desain',
    business: 'Sesuai milestone yang disepakati',
    enterprise: 'Sesuai tahapan analisis & milestone',
  },
  {
    category: 'Pendampingan & Revisi',
    feature: 'Dokumentasi, Pelatihan & SLA',
    essential: 'Konfigurasi deployment awal',
    professional: 'Pelatihan penggunaan dashboard',
    business: 'Dokumentasi penggunaan & pelatihan admin',
    enterprise: 'Dokumentasi teknis, pelatihan & support sesuai SLA',
  },
];

export const SOLUTION_GUIDE_ITEMS: SolutionGuideItem[] = [
  {
    title: 'Website Company Profile',
    recommendedTier: 'Essential · Professional',
    summary:
      'Dirancang untuk membangun kredibilitas perusahaan, menjelaskan layanan secara terstruktur, dan menangkap pertanyaan calon klien. Paket Essential cocok untuk profil ringkas hingga 5 halaman, sementara Professional menyediakan CMS sederhana, blog, dan penyimpanan data leads.',
  },
  {
    title: 'Website Bisnis Operasional',
    recommendedTier: 'Business',
    summary:
      'Ditujukan bagi bisnis yang membutuhkan lebih dari sekadar tampilan profil—mencakup manajemen produk atau layanan, sistem booking atau pemesanan sederhana, pencatatan transaksi, database, dan dashboard admin.',
  },
  {
    title: 'Website dengan Sistem Custom',
    recommendedTier: 'Business · Enterprise',
    summary:
      'Dibangun khusus mengikuti alur kerja unik perusahaan Anda dengan frontend, backend, database terstruktur, pengaturan hak akses, serta integrasi API yang disepakati sejak tahap perencanaan.',
  },
  {
    title: 'Enterprise Application Development',
    recommendedTier: 'Enterprise',
    summary:
      'Pengembangan sistem digital berskala besar yang dimulai dari analisis kebutuhan bisnis dan perancangan arsitektur, mencakup multi-user role permission, integrasi sistem eksternal, workflow lintas divisi, dashboard analitik, dan kontrak SLA.',
  },
];

export const COMMERCIAL_TERMS: CommercialTermItem[] = [
  {
    title: 'Biaya Pengembangan Satu Kali',
    detail:
      'Seluruh harga paket Website Development merupakan biaya pengembangan satu kali (one-time development fee) sesuai ruang lingkup yang disepakati, bukan biaya sewa website bulanan.',
  },
  {
    title: 'Domain & Hosting Transparan',
    detail:
      'Biaya domain dan hosting belum otomatis termasuk dalam harga paket. Pengadaan dapat menggunakan akun klien sendiri atau kami bantu konfigurasikan secara terpisah agar kepemilikan penuh tetap di tangan Anda.',
  },
  {
    title: 'Layanan Pihak Ketiga & Payment Gateway',
    detail:
      'Biaya layanan pihak ketiga seperti lisensi software berbayar, server cloud/VPS, email bisnis, layanan API berbayar, dan biaya transaksi payment gateway tidak otomatis termasuk dalam paket.',
  },
  {
    title: 'Fitur Tambahan di Luar Ruang Lingkup',
    detail:
      'Permintaan modul atau fitur tambahan di luar ruang lingkup paket yang disepakati akan dihitung sebagai biaya tambahan melalui estimasi tertulis sebelum dikerjakan.',
  },
  {
    title: 'Maintenance & Dukungan Pasca Garansi',
    detail:
      'Pemeliharaan rutin, pembaruan fitur berkala, dan dukungan teknis setelah masa garansi berakhir dapat dilanjutkan menggunakan kontrak maintenance atau SLA terpisah.',
  },
  {
    title: 'Pajak, Jadwal & Batas Revisi',
    detail:
      'Pajak mengikuti ketentuan perpajakan yang berlaku. Estimasi waktu pengerjaan ditentukan berdasarkan ruang lingkup proyek, dan revisi desain mengikuti batas revisi pada masing-masing paket.',
  },
];

export const PRICING_PACKAGE_BY_ID: Record<PricingTierId, PricingPackageConfig> =
  PRICING_PACKAGES.reduce((acc, pkg) => {
    acc[pkg.id] = pkg;
    return acc;
  }, {} as Record<PricingTierId, PricingPackageConfig>);

export const DIGITAL_MARKETING_PACKAGE_BY_ID: Record<
  DigitalMarketingTierId,
  DigitalMarketingPackageConfig
> = DIGITAL_MARKETING_PACKAGES.reduce((acc, pkg) => {
  acc[pkg.id] = pkg;
  return acc;
}, {} as Record<DigitalMarketingTierId, DigitalMarketingPackageConfig>);

// ============================================================================
// MOBILE APPLICATION DEVELOPMENT PRICING (ANDROID, iOS, ANDROID + iOS)
// ============================================================================
export const MOBILE_APP_PLATFORM_NOTE =
  'Package prices represent the selected platform configuration and agreed project scope. Alternative platform pricing is available based on the comparison table.';

export const MOBILE_APP_PACKAGES: MobileAppPackageConfig[] = [
  {
    id: 'mobile-starter',
    serviceCategory: 'mobile-application',
    order: 1,
    name: 'Business Starter',
    shortName: 'Business Starter',
    defaultPlatform: 'Android',
    startingPrice: 25000000,
    priceDisplay: 'Rp25.000.000',
    billingPeriod: 'one-time',
    platformPrices: {
      Android: { price: 25000000, display: 'Rp25.000.000' },
      iOS: { price: 30000000, display: 'Rp30.000.000' },
      'Android + iOS': { price: 38000000, display: 'Rp38.000.000' },
    },
    description:
      'Aplikasi mobile custom profesional untuk bisnis yang memulai kanal Android dengan backend, database, dan admin dashboard dasar.',
    features: [
      'Custom mobile application',
      'Maksimal 10–12 layar',
      'Custom UI/UX design',
      'Login dan registrasi pengguna',
      'Backend dan database',
      'Dashboard admin dasar',
      'Basic API integration',
      'Application testing',
      'Bantuan publikasi Google Play Store',
    ],
    isPopular: false,
    isActive: true,
    ctaLabel: 'Get Started',
    requestType: 'Konsultasi Proyek',
    budgetOption: 'Rp20–50 juta',
  },
  {
    id: 'mobile-professional',
    serviceCategory: 'mobile-application',
    order: 2,
    name: 'Business Professional',
    shortName: 'Business Professional',
    defaultPlatform: 'Android + iOS',
    startingPrice: 45000000,
    priceDisplay: 'Rp45.000.000',
    billingPeriod: 'one-time',
    platformPrices: {
      Android: { price: 35000000, display: 'Rp35.000.000' },
      iOS: { price: 38000000, display: 'Rp38.000.000' },
      'Android + iOS': { price: 45000000, display: 'Rp45.000.000' },
    },
    description:
      'Solusi aplikasi Android + iOS terstruktur dengan sistem multi-user, push notification, integrasi API, dan reporting untuk bisnis berkembang.',
    features: [
      'Maksimal 20 layar',
      'Professional UI/UX design',
      'Custom backend dan database',
      'Admin dashboard',
      'Multi-user system',
      'Push notification',
      'API integration',
      'Basic reporting and analytics',
      'Application testing',
      'Bantuan publikasi Google Play Store dan Apple App Store',
    ],
    isPopular: false,
    isActive: true,
    ctaLabel: 'Get Started',
    requestType: 'Konsultasi Proyek',
    budgetOption: 'Rp20–50 juta',
  },
  {
    id: 'mobile-enterprise-pro',
    serviceCategory: 'mobile-application',
    order: 3,
    name: 'Enterprise Professional',
    shortName: 'Enterprise Professional',
    defaultPlatform: 'Android + iOS',
    startingPrice: 75000000,
    priceDisplay: 'Rp75.000.000',
    billingPeriod: 'one-time',
    platformPrices: {
      Android: { price: 60000000, display: 'Rp60.000.000' },
      iOS: { price: 65000000, display: 'Rp65.000.000' },
      'Android + iOS': { price: 75000000, display: 'Rp75.000.000' },
    },
    description:
      'Arsitektur aplikasi mobile Android + iOS skala perusahaan dengan multi-role access, payment gateway, notifikasi real-time, dan dashboard lengkap.',
    features: [
      'Maksimal 35 layar',
      'Advanced UI/UX design',
      'Multi-role dan multi-level access',
      'Custom backend architecture',
      'Complete admin dashboard',
      'Payment gateway integration',
      'Real-time notification',
      'External system integration',
      'Reporting and analytics',
      'Advanced application testing',
      'Deployment dan publikasi aplikasi',
    ],
    isPopular: true,
    badgeLabel: 'MOST POPULAR',
    isActive: true,
    ctaLabel: 'Discuss Your Project',
    requestType: 'Minta Penawaran Harga',
    budgetOption: 'Rp50–100 juta',
  },
  {
    id: 'mobile-enterprise-custom',
    serviceCategory: 'mobile-application',
    order: 4,
    name: 'Enterprise Custom Solution',
    shortName: 'Enterprise Custom',
    defaultPlatform: 'Android + iOS',
    startingPrice: 125000000,
    priceDisplay: 'Mulai Rp125.000.000',
    billingPeriod: 'one-time',
    platformPrices: {
      Android: { price: null, display: 'Custom' },
      iOS: { price: null, display: 'Custom' },
      'Android + iOS': { price: 125000000, display: 'Mulai Rp125.000.000' },
    },
    description:
      'Pengembangan aplikasi mobile sepenuhnya custom untuk perusahaan dengan multi-cabang, integrasi ERP/CRM, tracking real-time, dan keamanan lanjutan.',
    features: [
      'Fully customized application development',
      'Custom system architecture',
      'Advanced multi-role system',
      'Multi-branch management',
      'ERP/CRM integration',
      'Real-time tracking',
      'Complex transaction management',
      'Custom backend infrastructure',
      'Advanced security implementation',
      'Technical documentation',
      'Deployment and technical assistance',
    ],
    isPopular: false,
    isActive: true,
    ctaLabel: 'Request a Consultation',
    requestType: 'Minta Penawaran Harga',
    budgetOption: 'Di atas Rp100 juta',
    commercialNote:
      'Harga akhir ditentukan berdasarkan analisis kebutuhan, arsitektur, dan kompleksitas sistem.',
  },
];

export const MOBILE_APP_PACKAGE_BY_ID: Record<MobileAppTierId, MobileAppPackageConfig> =
  MOBILE_APP_PACKAGES.reduce((acc, pkg) => {
    acc[pkg.id] = pkg;
    return acc;
  }, {} as Record<MobileAppTierId, MobileAppPackageConfig>);

export const MOBILE_APP_PROCESS_STEPS: MobileProcessStep[] = [
  {
    number: '01',
    title: 'Discovery & Requirement Analysis',
    description:
      'Pemetaan tujuan bisnis, alur pengguna, kebutuhan fungsional, pilihan platform, serta ruang lingkup proyek secara terukur.',
    icon: 'manage_search',
  },
  {
    number: '02',
    title: 'UI/UX Design',
    description:
      'Perancangan wireframe, arsitektur layar, design system, dan prototipe antarmuka profesional sesuai identitas brand.',
    icon: 'design_services',
  },
  {
    number: '03',
    title: 'System Architecture & Backend Development',
    description:
      'Pembangunan arsitektur server, skema database, API aman, sistem autentikasi, dan panel admin terpusat.',
    icon: 'dns',
  },
  {
    number: '04',
    title: 'Mobile Application Development',
    description:
      'Pengembangan aplikasi Android dan/atau iOS sesuai spesifikasi UI/UX, integrasi API, dan logika bisnis yang disepakati.',
    icon: 'developer_mode',
  },
  {
    number: '05',
    title: 'Quality Assurance & Testing',
    description:
      'Pengujian fungsional menyeluruh, validasi stabilitas, pengujian keamanan akses, dan verifikasi kompatibilitas perangkat.',
    icon: 'verified',
  },
  {
    number: '06',
    title: 'Deployment to Google Play Store and Apple App Store',
    description:
      'Penyiapan build produksi, konfigurasi rilis, dan pendampingan pengajuan publikasi pada akun resmi milik klien.',
    icon: 'publish',
  },
  {
    number: '07',
    title: 'Post-Launch Support',
    description:
      'Serah terima dokumentasi teknis, pendampingan operasional awal, serta opsi pemeliharaan berkala sesuai kesepakatan layanan.',
    icon: 'support_agent',
  },
];

export const MOBILE_APP_OPTIONAL_SERVICES: MobileOptionalService[] = [
  {
    name: 'Basic Maintenance',
    price: 'Rp1.500.000/bulan',
    category: 'Maintenance',
    note: 'Pemeliharaan rutin dasar & pemantauan stabilitas sesuai batas ruang lingkup paket.',
  },
  {
    name: 'Business Maintenance',
    price: 'Rp3.000.000/bulan',
    category: 'Maintenance',
    note: 'Pemeliharaan berkala menengah, penyesuaian pembaruan OS, dan dukungan teknis terjadwal.',
  },
  {
    name: 'Professional Maintenance',
    price: 'Rp5.000.000/bulan',
    category: 'Maintenance',
    note: 'Pemeliharaan prioritas untuk aplikasi skala perusahaan dengan jam kerja & SLA disepakati.',
  },
  {
    name: 'Feature Enhancement',
    price: 'Berdasarkan estimasi',
    category: 'Enhancement',
    note: 'Pengembangan atau peningkatan fitur tambahan di luar ruang lingkup awal.',
  },
  {
    name: 'Additional Module Development',
    price: 'Berdasarkan kompleksitas',
    category: 'Enhancement',
    note: 'Pembangunan modul operasional baru atau integrasi sistem lanjutan.',
  },
  {
    name: 'Store Publication Assistance',
    price: 'Rp1.500.000/platform',
    category: 'Deployment',
    note: 'Pendampingan pengajuan rilis tambahan atau publikasi ulang ke Google Play / App Store.',
  },
];

export const MOBILE_APP_OPTIONAL_SERVICES_NOTE =
  'Harga layanan tambahan merupakan biaya terpisah dari biaya pengembangan aplikasi. Untuk layanan maintenance, ruang lingkup, jam kerja, batas perbaikan, waktu respons, dan dukungan ditentukan berdasarkan paket dan kesepakatan layanan yang berlaku.';

export const MOBILE_APP_THIRD_PARTY_COSTS = {
  title: 'Development Fee Only — Third-Party Costs Not Included',
  ownershipNotice:
    'Google Play Console and Apple Developer accounts should be owned by the client. Third-party services, infrastructure, subscriptions, and transaction fees are billed separately.',
  excludedItems: [
    'Google Play Console developer account.',
    'Apple Developer Program membership.',
    'Cloud server dan hosting.',
    'Domain.',
    'Third-party API dan layanan berbayar.',
    'Payment gateway transaction fees.',
    'Maintenance berkelanjutan setelah masa garansi atau dukungan yang disepakati.',
  ],
};

const DEMO_SLUG_TO_TIER: Record<string, PricingTierId> = {
  // Essential showcase references
  'wedding-organizer': 'essential',
  'klinik-gigi': 'essential',
  detailing: 'essential',
  // Professional showcase references
  furniture: 'professional',
  kafe: 'professional',
  'kursus-bahasa': 'professional',
  skincare: 'professional',
  // Business showcase references
  'toko-baju': 'business',
  'toko-sepatu': 'business',
  bengkel: 'business',
  'rental-mobil': 'business',
  'airport-transfer': 'business',
  'hotel-resort': 'business',
  'villa-homestay': 'business',
  restoran: 'business',
  'travel-agency': 'business',
  'adventure-tour': 'business',
  // Enterprise showcase references
  'developer-properti': 'enterprise',
  properti: 'enterprise',
  'kursus-online': 'enterprise',
  'klinik-medis': 'enterprise',
  'event-venue': 'enterprise',
  supermarket: 'enterprise',
  elektronik: 'enterprise',
};

export function getPackageForDemoSlug(slug: string): PricingPackageConfig {
  const tierId = DEMO_SLUG_TO_TIER[slug] || 'business';
  return PRICING_PACKAGE_BY_ID[tierId];
}

export function formatPackagePrice(amount: number, prefix?: string): string {
  const formatted = `Rp${Math.max(0, Math.round(amount)).toLocaleString('id-ID')}`;
  return prefix ? `${prefix} ${formatted}` : formatted;
}
