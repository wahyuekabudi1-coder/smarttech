export type ServiceLineCategory = 'website-development' | 'mobile-application' | 'digital-marketing';

export interface ServiceCatalogItem {
  id: string;
  category: ServiceLineCategory;
  order: number;
  title: string;
  description: string;
  icon: string;
  features: string[];
  benefits?: string[];
  ctaLabel: string;
  serviceInterestLabel: string;
  isActive: boolean;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const SERVICE_CATALOG_VERSION = 2;

export const WEBSITE_DEVELOPMENT_HEADER = {
  eyebrow: 'Website Development Services',
  title: 'Website Development & Custom Web Solutions',
  description:
    'We design and develop professional websites and custom digital solutions to help businesses establish their online presence, streamline operations, and grow their business.',
  primaryCta: 'Discuss Your Project',
};

export const MOBILE_APPLICATION_HEADER = {
  eyebrow: 'Mobile Application Development Services',
  title: 'Mobile Application Development',
  subtitle: 'Custom Android & iOS Application Development',
  description:
    'We build professional, scalable, and secure mobile applications tailored to your business needs. From concept and UI/UX design to backend development, deployment, and ongoing technical support.',
  primaryCta: 'Discuss Your Application Project',
  positioningHighlights: [
    'Custom mobile application development',
    'Professional UI/UX design',
    'Backend and database development',
    'API and third-party integration',
    'Admin dashboard development',
    'Application testing and deployment',
    'Technical support and maintenance',
  ],
};

export const DIGITAL_MARKETING_HEADER = {
  eyebrow: 'Digital Marketing Services',
  title: 'Digital Marketing & Advertising Solutions',
  description:
    'We help businesses reach their target audience, increase brand visibility, and generate more business opportunities through strategic digital marketing and advertising management.',
  primaryCta: 'Discuss Your Marketing Strategy',
  scopeDisclaimer:
    'Catatan ruang lingkup: Layanan Digital Marketing di atas dapat dikerjakan secara terpisah atau sesuai kontrak kerja sama yang disepakati. Paket Google Ads Management hanya mencakup pengelolaan kampanye Google Ads sesuai ketentuan masing-masing paket, bukan seluruh layanan digital marketing sekaligus.',
};

export const WEBSITE_DEVELOPMENT_SERVICES: ServiceCatalogItem[] = [
  {
    id: 'wd-company-profile',
    category: 'website-development',
    order: 1,
    title: 'Company Profile Website',
    description:
      'Pembuatan website profil perusahaan profesional untuk memperkenalkan identitas, layanan, informasi, dan kredibilitas bisnis.',
    icon: 'corporate_fare',
    features: [
      'Struktur halaman Home, About, Services, Portfolio, dan Contact',
      'Desain responsif rapi untuk desktop, tablet, dan mobile',
      'Formulir kontak, integrasi WhatsApp, dan SEO On-Page dasar',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'Website Company Profile',
    isActive: true,
  },
  {
    id: 'wd-business-website',
    category: 'website-development',
    order: 2,
    title: 'Business Website',
    description:
      'Website bisnis dengan halaman dan fitur yang disesuaikan dengan kebutuhan operasional perusahaan.',
    icon: 'business_center',
    features: [
      'Pengelolaan konten & katalog produk atau layanan terstruktur',
      'Formulir leads dengan penyimpanan data dan analitik dasar',
      'Desain UI/UX custom sesuai karakter dan target pasar bisnis',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'Website Company Profile',
    isActive: true,
  },
  {
    id: 'wd-ecommerce',
    category: 'website-development',
    order: 3,
    title: 'E-Commerce Website',
    description:
      'Pengembangan website toko online dengan katalog produk, keranjang, checkout, dan pengelolaan transaksi.',
    icon: 'shopping_bag',
    features: [
      'Katalog produk lengkap dengan kategori, pencarian, dan varian',
      'Alur keranjang belanja, checkout, dan pencatatan data transaksi',
      'Dashboard admin untuk pengelolaan produk dan status pesanan',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'E-commerce Website',
    isActive: true,
  },
  {
    id: 'wd-custom-webapp',
    category: 'website-development',
    order: 4,
    title: 'Custom Web Application',
    description:
      'Pengembangan aplikasi berbasis web dengan frontend, backend, database, dashboard, dan workflow khusus.',
    icon: 'developer_board',
    features: [
      'Analisis kebutuhan bisnis dan perencanaan arsitektur sistem',
      'Pengembangan frontend, backend, dan database terstruktur',
      'Multi-user, role permission, dan workflow operasional khusus',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'Custom Website / Web Application',
    isActive: true,
  },
  {
    id: 'wd-booking-reservation',
    category: 'website-development',
    order: 5,
    title: 'Booking & Reservation System',
    description:
      'Sistem pemesanan dan reservasi untuk hotel, travel, rental, klinik, dan bisnis jasa.',
    icon: 'calendar_month',
    features: [
      'Pemilihan jadwal, layanan, kamar, atau armada secara terstruktur',
      'Konfirmasi pemesanan dan manajemen ketersediaan slot',
      'Riwayat pemesanan pelanggan dan pengelolaan jadwal di admin',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'Custom Website / Web Application',
    isActive: true,
  },
  {
    id: 'wd-admin-dashboard',
    category: 'website-development',
    order: 6,
    title: 'Admin Dashboard & Business Management',
    description:
      'Dashboard pengelolaan data, pengguna, transaksi, laporan, dan operasional bisnis.',
    icon: 'dashboard_customize',
    features: [
      'Manajemen data operasional, pelanggan, dan transaksi terpusat',
      'Pengaturan hak akses pengguna bertingkat sesuai divisi',
      'Ringkasan laporan dan analitik kinerja bisnis',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'Sistem Informasi / Dashboard',
    isActive: true,
  },
  {
    id: 'wd-api-integration',
    category: 'website-development',
    order: 7,
    title: 'API Integration',
    description:
      'Integrasi sistem dengan layanan eksternal sesuai kebutuhan proyek.',
    icon: 'hub',
    features: [
      'Penghubung API payment gateway, ekspedisi, atau sistem internal',
      'Sinkronisasi data antar-aplikasi secara aman dan terdokumentasi',
      'Implementasi disesuaikan dengan kesepakatan ruang lingkup teknis',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'Custom Website / Web Application',
    isActive: true,
  },
  {
    id: 'wd-maintenance',
    category: 'website-development',
    order: 8,
    title: 'Website Maintenance',
    description:
      'Pemeliharaan website, pembaruan sistem, pemeriksaan bug, dan dukungan teknis berdasarkan kesepakatan layanan.',
    icon: 'build_circle',
    features: [
      'Pembaruan sistem berkala dan pemeriksaan stabilitas website',
      'Perbaikan bug teknis dan pemantauan keamanan dasar',
      'Dukungan teknis terstruktur sesuai kontrak maintenance / SLA',
    ],
    ctaLabel: 'Discuss Your Project',
    serviceInterestLabel: 'Website Redesign',
    isActive: true,
  },
];

export const DIGITAL_MARKETING_SERVICES: ServiceCatalogItem[] = [
  {
    id: 'dm-google-ads-management',
    category: 'digital-marketing',
    order: 1,
    title: 'Google Ads Management',
    description:
      'Pengelolaan kampanye iklan Google untuk meningkatkan jangkauan, traffic, leads, dan peluang penjualan.',
    icon: 'ads_click',
    benefits: [
      'Kampanye dikelola secara terstruktur oleh tim spesialis iklan',
      'Kontrol penuh atas akun dan anggaran iklan tetap berada di tangan klien',
    ],
    features: [
      'Setup struktur kampanye, ad group, dan penargetan audiens',
      'Monitoring rutin, penyesuaian bid, dan laporan performa berkala',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'Digital Marketing',
    isActive: true,
  },
  {
    id: 'dm-google-search-ads',
    category: 'digital-marketing',
    order: 2,
    title: 'Google Search Ads',
    description:
      'Pengelolaan iklan pencarian berdasarkan keyword dan kebutuhan target pasar.',
    icon: 'search',
    benefits: [
      'Menjangkau calon pelanggan saat mereka aktif mencari produk atau jasa Anda',
      'Efisiensi anggaran melalui pemilihan kata kunci relevan dan negative keyword',
    ],
    features: [
      'Riset kata kunci potensial dan penyusunan copy iklan pencarian',
      'Evaluasi search terms dan penyempurnaan relevansi iklan',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'Digital Marketing',
    isActive: true,
  },
  {
    id: 'dm-google-display-ads',
    category: 'digital-marketing',
    order: 3,
    title: 'Google Display Ads',
    description:
      'Pengelolaan kampanye display untuk meningkatkan awareness dan jangkauan audiens.',
    icon: 'web_stories',
    benefits: [
      'Memperluas pengenalan merek di jaringan situs partner Google',
      'Mendukung strategi remarketing kepada pengunjung yang relevan',
    ],
    features: [
      'Segmentasi audiens, penempatan iklan, dan pengaturan frekuensi tayang',
      'Pemantauan performa banner dan optimasi penargetan display',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'Digital Marketing',
    isActive: true,
  },
  {
    id: 'dm-youtube-ads',
    category: 'digital-marketing',
    order: 4,
    title: 'YouTube Ads',
    description:
      'Pengelolaan kampanye video advertising melalui jaringan YouTube.',
    icon: 'smart_display',
    benefits: [
      'Menyampaikan pesan produk secara visual kepada audiens tertarget',
      'Meningkatkan brand recall untuk peluncuran produk maupun layanan',
    ],
    features: [
      'Pengaturan format iklan video (in-stream, in-feed) dan segmentasi minat',
      'Evaluasi view rate, jangkauan, dan efisiensi biaya penayangan',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'Digital Marketing',
    isActive: true,
  },
  {
    id: 'dm-google-ads-optimization',
    category: 'digital-marketing',
    order: 5,
    title: 'Google Ads Optimization',
    description:
      'Evaluasi performa kampanye, keyword, targeting, bidding, dan optimasi sesuai tujuan iklan.',
    icon: 'tune',
    benefits: [
      'Mengurangi pemborosan klik yang tidak relevan dengan profil pelanggan',
      'Menyelaraskan strategi bidding dan penargetan dengan data aktual',
    ],
    features: [
      'Audit struktur akun, Quality Score, keyword negatif, dan ekstensi iklan',
      'Rekomendasi perbaikan berkala berbasis laporan performa kampanye',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'Digital Marketing',
    isActive: true,
  },
  {
    id: 'dm-seo-management',
    category: 'digital-marketing',
    order: 6,
    title: 'SEO Management',
    description:
      'Optimasi website agar memiliki struktur dan konten yang lebih baik untuk visibilitas mesin pencari.',
    icon: 'travel_explore',
    benefits: [
      'Membangun fondasi visibilitas organik jangka panjang bagi website bisnis',
      'Meningkatkan keterbacaan struktur halaman oleh mesin pencari',
    ],
    features: [
      'Audit SEO On-Page, struktur heading, metadata, dan sitemap',
      'Rekomendasi perbaikan konten dan pemantauan Google Search Console',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'SEO Optimization',
    isActive: true,
  },
  {
    id: 'dm-social-media-marketing',
    category: 'digital-marketing',
    order: 7,
    title: 'Social Media Marketing',
    description:
      'Strategi dan pengelolaan pemasaran melalui platform media sosial sesuai ruang lingkup kerja sama.',
    icon: 'campaign',
    benefits: [
      'Menjaga konsistensi komunikasi merek di kanal media sosial target pasar',
      'Mendukung interaksi dan kesadaran audiens terhadap produk atau layanan',
    ],
    features: [
      'Perencanaan kalender konten dan pesan kampanye media sosial',
      'Evaluasi keterlibatan audiens sesuai ruang lingkup kontrak kerja sama',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'Digital Marketing',
    isActive: true,
  },
  {
    id: 'dm-digital-strategy',
    category: 'digital-marketing',
    order: 8,
    title: 'Digital Marketing Strategy',
    description:
      'Perencanaan strategi pemasaran digital berdasarkan target pasar, tujuan bisnis, dan kebutuhan klien.',
    icon: 'insights',
    benefits: [
      'Menyusun peta jalan kanal pemasaran yang realistis dan terukur',
      'Menghindari pengeluaran iklan tanpa arah dan objektif yang jelas',
    ],
    features: [
      'Pemetaan audiens target, funnel akuisisi, dan prioritas kanal digital',
      'Rekomendasi alokasi aktivitas pemasaran dan indikator evaluasi kinerja',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
    serviceInterestLabel: 'Digital Marketing',
    isActive: true,
  },
];

export const MOBILE_APPLICATION_SERVICES: ServiceCatalogItem[] = [
  {
    id: 'mob-android-dev',
    category: 'mobile-application',
    order: 1,
    title: 'Custom Android Application Development',
    description:
      'Pengembangan aplikasi Android custom berstandar produksi untuk kebutuhan operasional bisnis, layanan pelanggan, maupun ekosistem perusahaan.',
    icon: 'android',
    benefits: [
      'Menjangkau basis pengguna Android yang luas di Indonesia secara stabil',
      'Dirancang khusus mengikuti alur bisnis dan kebutuhan operasional klien',
    ],
    features: [
      'Arsitektur aplikasi Android terstruktur dan mudah dikembangkan',
      'Optimasi performa pada beragam ukuran layar dan perangkat Android',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-ios-dev',
    category: 'mobile-application',
    order: 2,
    title: 'Custom iOS Application Development',
    description:
      'Pengembangan aplikasi iOS khusus dengan standar antarmuka Apple, keamanan data terukur, dan pengalaman pengguna yang halus.',
    icon: 'phone_iphone',
    benefits: [
      'Menghadirkan pengalaman premium bagi segmen pelanggan pengguna iPhone',
      'Memenuhi standar pedoman desain dan review Apple App Store',
    ],
    features: [
      'Antarmuka presisi sesuai pedoman Human Interface Guidelines',
      'Integrasi penuh dengan layanan backend dan autentikasi aman',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-cross-platform',
    category: 'mobile-application',
    order: 3,
    title: 'Cross-Platform Mobile Application Development',
    description:
      'Pengembangan aplikasi terpadu untuk Android dan iOS secara efisien dengan konsistensi antarmuka dan pemeliharaan kode yang rapi.',
    icon: 'devices',
    benefits: [
      'Peluncuran serentak di Android dan iOS dengan pengalaman konsisten',
      'Efisiensi pengelolaan pembaruan fitur lintas kedua platform',
    ],
    features: [
      'Satu standar desain dan logika bisnis untuk Android & iOS',
      'Terhubung ke arsitektur backend dan database terpusat',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-uiux-design',
    category: 'mobile-application',
    order: 4,
    title: 'Professional UI/UX Design',
    description:
      'Perancangan pengalaman pengguna, user flow, wireframe, dan desain antarmuka modern yang intuitif sebelum tahap pengembangan dimulai.',
    icon: 'design_services',
    benefits: [
      'Meminimalkan kebingungan pengguna melalui alur navigasi yang jelas',
      'Menyelaraskan tampilan aplikasi dengan identitas korporasi brand',
    ],
    features: [
      'Pemetaan user journey, screen architecture, dan prototipe interaktif',
      'Design system komponen konsisten untuk skalabilitas fitur ke depan',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-backend-database',
    category: 'mobile-application',
    order: 5,
    title: 'Backend & Database Development',
    description:
      'Pembangunan arsitektur server, API internal, manajemen autentikasi, dan struktur database yang aman serta siap bertumbuh.',
    icon: 'database',
    benefits: [
      'Menjaga keandalan transaksi, integritas data, dan keamanan akses pengguna',
      'Memudahkan integrasi lintas aplikasi mobile, web, dan sistem internal',
    ],
    features: [
      'Perancangan skema database relasional dan endpoint API terstruktur',
      'Kontrol otorisasi multi-role, enkripsi kredensial, dan validasi server',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-admin-dashboard',
    category: 'mobile-application',
    order: 6,
    title: 'Admin Dashboard Development',
    description:
      'Panel kontrol berbasis web untuk mengelola pengguna, konten, transaksi, cabang, notifikasi, dan pelaporan operasional aplikasi.',
    icon: 'admin_panel_settings',
    benefits: [
      'Memberikan kendali operasional penuh kepada tim internal secara terpusat',
      'Mempercepat pengambilan keputusan melalui ringkasan data dan laporan',
    ],
    features: [
      'Manajemen data operasional, hak akses staf, dan pemantauan aktivitas',
      'Laporan ringkas dan ekspor data sesuai kebutuhan ruang lingkup proyek',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-api-integration',
    category: 'mobile-application',
    order: 7,
    title: 'API & Third-Party Integration',
    description:
      'Penghubungan aplikasi mobile dengan sistem ERP, CRM, layanan pengiriman, peta, autentikasi, maupun API eksternal sesuai kebutuhan.',
    icon: 'hub',
    benefits: [
      'Menyatukan alur data aplikasi mobile dengan sistem bisnis yang sudah berjalan',
      'Mengurangi input manual berulang antar departemen',
    ],
    features: [
      'Integrasi REST API dan webhook terverifikasi dengan sistem pihak ketiga',
      'Sinkronisasi data terukur dengan pencatatan log kesalahan',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-payment-gateway',
    category: 'mobile-application',
    order: 8,
    title: 'Payment Gateway Integration',
    description:
      'Integrasi pembayaran digital yang aman di dalam aplikasi untuk mendukung transaksi otomatis, verifikasi status, dan rekonsiliasi.',
    icon: 'payments',
    benefits: [
      'Mempermudah pelanggan menyelesaikan pembayaran langsung dari aplikasi',
      'Verifikasi status transaksi otomatis melalui callback terverifikasi',
    ],
    features: [
      'Dukungan metode pembayaran melalui penyedia payment gateway pilihan klien',
      'Penanganan status transaksi dan pencatatan riwayat pembayaran',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-qa-testing',
    category: 'mobile-application',
    order: 9,
    title: 'Application Testing & Quality Assurance',
    description:
      'Pengujian fungsional, stabilitas, keamanan alur akses, dan kompatibilitas perangkat secara sistematis sebelum aplikasi dirilis.',
    icon: 'fact_check',
    benefits: [
      'Mengurangi risiko bug kritis saat aplikasi digunakan oleh pelanggan',
      'Memastikan setiap fitur berjalan sesuai dokumen ruang lingkup proyek',
    ],
    features: [
      'Pengujian skenario pengguna (UAT), validasi API, dan pengecekan UI',
      'Verifikasi performa dan perbaikan temuan sebelum publikasi store',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-store-deployment',
    category: 'mobile-application',
    order: 10,
    title: 'Google Play Store & Apple App Store Deployment',
    description:
      'Pendampingan proses build rilis, penyiapan aset metadata, konfigurasi penandatanganan, dan pengajuan publikasi ke toko aplikasi resmi.',
    icon: 'publish',
    benefits: [
      'Memastikan proses pengajuan mematuhi kebijakan Google Play dan App Store',
      'Akun developer tetap 100% dimiliki dan dikendalikan oleh klien',
    ],
    features: [
      'Persiapan build produksi (AAB/IPA) dan kelengkapan listing aplikasi',
      'Pendampingan proses review hingga aplikasi siap diakses pengguna',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
  {
    id: 'mob-support-maintenance',
    category: 'mobile-application',
    order: 11,
    title: 'Technical Support & Maintenance',
    description:
      'Layanan pemeliharaan teknis berkala, pemantauan stabilitas, penyesuaian pembaruan OS, dan pengembangan modul lanjutan secara terpisah.',
    icon: 'support_agent',
    benefits: [
      'Menjaga aplikasi tetap kompatibel dengan pembaruan sistem operasi terbaru',
      'Memberikan dukungan teknis terstruktur sesuai paket layanan yang disepakati',
    ],
    features: [
      'Tersedia paket maintenance berkala (Basic, Business, Professional)',
      'Ruang lingkup, jam kerja, batas perbaikan, dan waktu respons sesuai perjanjian',
    ],
    ctaLabel: 'Discuss Your Application Project',
    serviceInterestLabel: 'Mobile Application Development',
    isActive: true,
  },
];

export const DEFAULT_SERVICE_CATALOG: ServiceCatalogItem[] = [
  ...WEBSITE_DEVELOPMENT_SERVICES,
  ...MOBILE_APPLICATION_SERVICES,
  ...DIGITAL_MARKETING_SERVICES,
];

export const WEBSITE_DEVELOPMENT_FAQ: FaqItem[] = [
  {
    question: 'Berapa lama proses pembuatan website?',
    answer:
      'Estimasi waktu pengerjaan bergantung pada ruang lingkup paket dan kelengkapan materi dari klien. Secara umum, paket Essential sekitar 5–7 hari kerja, Professional 10–14 hari kerja, Business 21–35 hari kerja, sedangkan Enterprise mengikuti jadwal milestone hasil analisis kebutuhan.',
  },
  {
    question: 'Apakah harga sudah termasuk domain dan hosting?',
    answer:
      'Biaya paket adalah biaya pengembangan satu kali dan belum otomatis termasuk domain maupun hosting. Anda dapat menggunakan akun domain/hosting sendiri atau kami bantu proses pengadaan dan konfigurasinya secara terpisah agar kepemilikan penuh tetap berada pada klien.',
  },
  {
    question: 'Apakah website dapat dikembangkan lagi?',
    answer:
      'Ya. Website dibangun dengan struktur kode yang rapi dan terdokumentasi sehingga dapat dikembangkan di masa mendatang, baik penambahan halaman, modul baru, maupun peningkatan ke sistem custom sesuai pertumbuhan bisnis Anda.',
  },
  {
    question: 'Apakah tersedia dashboard admin?',
    answer:
      'Ketersediaan dashboard admin mengikuti paket yang dipilih. Paket Essential berfokus pada website profil statis tanpa CMS penuh; paket Professional mencakup CMS sederhana untuk konten dan blog; paket Business mencakup dashboard admin untuk produk, layanan, dan transaksi; sedangkan Enterprise menyediakan dashboard admin multi-level sesuai kebutuhan.',
  },
  {
    question: 'Apakah ada layanan maintenance?',
    answer:
      'Tersedia. Setelah website dirilis dan masa garansi teknis selesai, Anda dapat melanjutkan pemeliharaan berkala, pembaruan sistem, dan dukungan teknis melalui layanan Website Maintenance atau kontrak SLA terpisah sesuai kebutuhan.',
  },
  {
    question: 'Apakah fitur tambahan dikenakan biaya?',
    answer:
      'Ya. Permintaan fitur, integrasi API, atau halaman tambahan di luar ruang lingkup paket yang disepakati akan dihitung sebagai biaya tambahan dengan estimasi tertulis yang transparan sebelum pengerjaan dilakukan.',
  },
];

export const DIGITAL_MARKETING_FAQ: FaqItem[] = [
  {
    question: 'Apakah harga paket sudah termasuk biaya iklan Google?',
    answer:
      'Tidak. Seluruh harga pada paket Google Ads Management adalah Management Fee Only (biaya jasa pengelolaan kampanye oleh Smart Tech Digital Indonesia). Advertising budget atau biaya klik/tayang iklan ke Google tidak termasuk dalam harga paket.',
  },
  {
    question: 'Siapa yang membayar advertising budget?',
    answer:
      'Advertising budget dibayarkan langsung oleh klien kepada Google melalui metode pembayaran yang terhubung pada akun Google Ads milik klien, terpisah sepenuhnya dari tagihan management fee Smart Tech Digital Indonesia.',
  },
  {
    question: 'Apakah akun Google Ads tetap milik klien?',
    answer:
      'Ya, 100% akun Google Ads, data historis kampanye, dan pengaturan penagihan iklan tetap menjadi milik klien. Tim kami bekerja melalui akses pengelolaan resmi agar transparansi tetap terjaga.',
  },
  {
    question: 'Apakah klien mendapatkan laporan performa?',
    answer:
      'Ya. Klien menerima laporan performa kampanye secara berkala yang merangkum data penayangan, klik, penggunaan anggaran iklan, serta rekomendasi optimasi lanjutan sesuai tujuan kampanye. Perlu diketahui bahwa performa iklan dipengaruhi banyak faktor pasar sehingga kami tidak menjanjikan jumlah leads atau omzet tertentu.',
  },
  {
    question: 'Apakah landing page termasuk dalam paket?',
    answer:
      'Tidak. Paket Google Ads Management fokus pada pengelolaan dan optimasi kampanye iklan Google. Pembuatan atau perbaikan landing page maupun website tersedia secara terpisah pada layanan Website Development.',
  },
  {
    question: 'Bisakah klien meningkatkan paket?',
    answer:
      'Tentu. Anda dapat meningkatkan (upgrade) paket ke tingkat jumlah campaign yang lebih tinggi pada periode penagihan berikutnya saat kebutuhan ekspansi kampanye bisnis Anda bertambah.',
  },
  {
    question: 'Apakah jumlah campaign dapat disesuaikan?',
    answer:
      'Jumlah campaign mengikuti kuota pada masing-masing paket (Starter: 1 Campaign, Professional: 2–4 Campaign, Business: 5–10 Campaign, Enterprise: 11–20 Campaign). Apabila perusahaan Anda membutuhkan pengelolaan di atas 20 campaign, tim kami dapat menyiapkan penawaran khusus berdasarkan ruang lingkup.',
  },
];

export const MOBILE_APPLICATION_FAQ: FaqItem[] = [
  {
    question: 'Apakah aplikasi tersedia untuk Android dan iOS?',
    answer:
      'Ya. Smart Tech Digital Indonesia mengembangkan aplikasi mobile untuk Android, iOS, maupun keduanya (Android + iOS) sesuai paket dan konfigurasi platform yang dipilih klien.',
  },
  {
    question: 'Apa perbedaan harga Android dan iOS?',
    answer:
      'Setiap paket memiliki struktur harga transparan berdasarkan platform pada tabel Mobile Application Platform Pricing. Contohnya untuk Business Starter: Android Rp25.000.000, iOS Rp30.000.000, dan Android + iOS Rp38.000.000; Business Professional: Android Rp35.000.000, iOS Rp38.000.000, dan Android + iOS Rp45.000.000; Enterprise Professional: Android Rp60.000.000, iOS Rp65.000.000, dan Android + iOS Rp75.000.000.',
  },
  {
    question: 'Apakah backend dan database termasuk?',
    answer:
      'Ya. Seluruh paket pengembangan aplikasi mobile telah mencakup pembangunan backend, database, serta dashboard admin sesuai ruang lingkup masing-masing paket.',
  },
  {
    question: 'Siapa pemilik akun Google Play Console?',
    answer:
      'Akun Google Play Console harus dimiliki dan didaftarkan atas nama klien. Biaya pendaftaran akun developer merupakan biaya pihak ketiga yang terpisah dari biaya pengembangan aplikasi.',
  },
  {
    question: 'Siapa pemilik akun Apple Developer?',
    answer:
      'Akun Apple Developer Program harus dimiliki dan dikelola atas nama klien. Biaya keanggotaan tahunan Apple Developer Program dibayarkan langsung oleh klien kepada Apple dan tidak termasuk dalam paket pengembangan.',
  },
  {
    question: 'Apakah biaya server termasuk?',
    answer:
      'Tidak. Biaya cloud server, hosting, domain, layanan API berbayar pihak ketiga, serta biaya transaksi payment gateway merupakan biaya operasional terpisah agar kepemilikan penuh infrastruktur tetap berada pada klien.',
  },
  {
    question: 'Apakah payment gateway dapat diintegrasikan?',
    answer:
      'Ya. Integrasi payment gateway tersedia penuh pada paket Enterprise Professional dan Enterprise Custom Solution, atau dapat ditambahkan sebagai modul sesuai analisis ruang lingkup proyek. Biaya transaksi payment gateway dibebankan terpisah sesuai tarif penyedia layanan.',
  },
  {
    question: 'Apakah tersedia maintenance setelah aplikasi diluncurkan?',
    answer:
      'Tersedia. Klien dapat memilih layanan opsional terpisah seperti Basic Maintenance (Rp1.500.000/bulan), Business Maintenance (Rp3.000.000/bulan), atau Professional Maintenance (Rp5.000.000/bulan). Ruang lingkup, jam kerja, batas perbaikan, dan waktu respons ditetapkan berdasarkan paket dan kesepakatan layanan.',
  },
  {
    question: 'Apakah penambahan fitur dikenakan biaya?',
    answer:
      'Ya. Penambahan fitur (Feature Enhancement) atau pengembangan modul baru (Additional Module Development) di luar ruang lingkup awal yang disepakati merupakan layanan terpisah yang dihitung berdasarkan estimasi dan kompleksitas pekerjaan.',
  },
  {
    question: 'Berapa lama proses pengembangan aplikasi?',
    answer:
      'Durasi pengembangan bergantung pada jumlah layar, pilihan platform (Android, iOS, atau keduanya), kompleksitas backend, integrasi sistem eksternal, serta kelengkapan kebutuhan bisnis. Jadwal milestone resmi disusun bersama pada tahap Discovery & Requirement Analysis sebelum pengembangan dimulai.',
  },
];
