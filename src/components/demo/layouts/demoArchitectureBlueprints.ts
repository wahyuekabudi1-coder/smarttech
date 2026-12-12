export type DemoSectionKey =
  | 'workspace'
  | 'about'
  | 'offers'
  | 'process'
  | 'gallery'
  | 'reviews'
  | 'faq'
  | 'contact';

export type IndustryHeaderVariant =
  | 'fashion-editorial-centered'
  | 'shoes-athletic-bar'
  | 'electronics-dark-tech'
  | 'grocery-market-utility'
  | 'beauty-atelier-minimal'
  | 'furniture-architectural'
  | 'workshop-industrial-steel'
  | 'detailing-obsidian-specular'
  | 'rental-mobility-search'
  | 'transfer-executive-gold'
  | 'hotel-hospitality-crest'
  | 'villa-tropical-serene'
  | 'restaurant-gastronomy'
  | 'cafe-roastery-artisan'
  | 'travel-luxury-voyage'
  | 'adventure-expedition-bold'
  | 'property-search-corporate'
  | 'developer-architectural-dark'
  | 'clinic-medical-accessible'
  | 'dental-studio-clean'
  | 'course-saas-learning'
  | 'language-academic-intl'
  | 'wedding-romantic-centered'
  | 'venue-convention-grand';

export type IndustryHeroVariant =
  | 'fashion-fullscreen-editorial'
  | 'shoes-sporty-campaign'
  | 'electronics-futuristic-stage'
  | 'grocery-fresh-mosaic'
  | 'beauty-asymmetric-portrait'
  | 'furniture-interior-fullbleed'
  | 'workshop-industrial-cinematic'
  | 'detailing-specular-studio'
  | 'rental-fleet-search'
  | 'transfer-chauffeur-panoramic'
  | 'hotel-coastal-panorama'
  | 'villa-layered-sanctuary'
  | 'restaurant-culinary-fullwidth'
  | 'cafe-roastery-story'
  | 'travel-destination-cinematic'
  | 'adventure-mountain-landscape'
  | 'property-featured-search'
  | 'developer-masterplan-arch'
  | 'clinic-healthcare-calm'
  | 'dental-aesthetic-studio'
  | 'course-lms-platform'
  | 'language-academy-split'
  | 'wedding-romantic-framed'
  | 'venue-grand-ballroom';

export type IndustryReviewVariant =
  | 'fashion-editorial-stories'
  | 'gear-verified-specs'
  | 'grocery-household-notes'
  | 'workshop-service-records'
  | 'hospitality-guestbook'
  | 'gastronomy-dining-critique'
  | 'traveler-field-journal'
  | 'clinical-patient-care'
  | 'student-outcome-cards'
  | 'romantic-couple-letters'
  | 'corporate-executive-proof';

export type IndustryFooterVariant =
  | 'fashion-house-editorial'
  | 'ecommerce-retail-full'
  | 'automotive-workshop-pro'
  | 'hospitality-resort-luxury'
  | 'gastronomy-bistro-warm'
  | 'travel-expedition-curated'
  | 'healthcare-clinic-trust'
  | 'education-corporate-structured';

export interface DemoSectionLabels {
  aboutHeading?: string;
  offersHeading?: string;
  processHeading?: string;
  galleryHeading?: string;
  reviewsHeading?: string;
  faqHeading?: string;
  contactHeading?: string;
}

export interface DemoArchitectureBlueprint {
  slug: string;
  headerVariant: IndustryHeaderVariant;
  heroVariant: IndustryHeroVariant;
  reviewVariant: IndustryReviewVariant;
  footerVariant: IndustryFooterVariant;
  /** Unique Information Architecture section order for this industry */
  sectionOrder: DemoSectionKey[];
  /** Tailored section headings matching this industry's voice */
  sectionLabels: DemoSectionLabels;
  /** Industry-native 4-step checkout labels */
  checkoutSteps: [string, string, string, string];
  /** Header primary CTA text */
  headerCtaLabel: string;
  /** Hero primary CTA text */
  heroPrimaryCta: string;
  /** Hero secondary CTA text */
  heroSecondaryCta: string;
  /** Hero secondary scroll target */
  heroSecondaryTarget: string;
  /** Footer column headers tailored to industry */
  footerColumnTitles: {
    services: string;
    navigation: string;
    info: string;
  };
  /** Concise top-level navigation links matched to this industry's IA */
  navMenu: { label: string; targetId: string }[];
}

export const DEMO_ARCHITECTURE_BLUEPRINTS: Record<string, DemoArchitectureBlueprint> = {
  // =========================================================================
  // 01. FASHION STORE — AURA Atelier
  // Editorial fashion house: Hero -> Collection -> Lookbook -> Brand Story -> Reviews -> Seasonal Offers -> FAQ & Care
  // =========================================================================
  'toko-baju': {
    slug: 'toko-baju',
    headerVariant: 'fashion-editorial-centered',
    heroVariant: 'fashion-fullscreen-editorial',
    reviewVariant: 'fashion-editorial-stories',
    footerVariant: 'fashion-house-editorial',
    sectionOrder: ['workspace', 'gallery', 'about', 'reviews', 'offers', 'process', 'faq', 'contact'],
    sectionLabels: {
      galleryHeading: 'Editorial Lookbook & Campaign',
      aboutHeading: 'Filosofi Atelier & Serat Alami',
      reviewsHeading: 'Editorial Client Stories',
      offersHeading: 'Seasonal Capsule & Private Offers',
      processHeading: 'Standar Fitting & Pengiriman Butik',
      faqHeading: 'Client Care & Panduan Ukuran',
      contactHeading: 'Private Styling & Butik Kami',
    },
    checkoutSteps: ['Tas Belanja & Ukuran', 'Metode Pembayaran', 'Simulasi Bayar', 'Struk Butik'],
    headerCtaLabel: 'Belanja Koleksi',
    heroPrimaryCta: 'Jelajahi Koleksi Baru',
    heroSecondaryCta: 'Lihat Lookbook',
    heroSecondaryTarget: 'demo-gallery',
    footerColumnTitles: {
      services: 'Collections',
      navigation: 'Maison AURA',
      info: 'Client Care & Boutique',
    },
    navMenu: [
      { label: 'Collections', targetId: 'demo-workspace' },
      { label: 'Lookbook', targetId: 'demo-gallery' },
      { label: 'Brand Story', targetId: 'demo-about' },
      { label: 'Stories', targetId: 'demo-reviews' },
      { label: 'Client Care', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 02. SHOES STORE — STRIDE Lab
  // Athletic footwear lab: Hero -> Footwear Lab -> Engineering -> Drops -> Process -> Wear-Test Reviews -> Gallery -> FAQ -> Contact
  // =========================================================================
  'toko-sepatu': {
    slug: 'toko-sepatu',
    headerVariant: 'shoes-athletic-bar',
    heroVariant: 'shoes-sporty-campaign',
    reviewVariant: 'gear-verified-specs',
    footerVariant: 'ecommerce-retail-full',
    sectionOrder: ['workspace', 'about', 'offers', 'process', 'reviews', 'gallery', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'HyperCushion Lab & Biomekanika',
      offersHeading: 'Limited Drops & Runner Bundles',
      processHeading: 'Dari Size Fit ke Lintasan Lari',
      reviewsHeading: 'Wear-Test & Runner Reviews',
      galleryHeading: 'Track & Street Performance Look',
      faqHeading: 'Size Guide, Tukar Ukuran & FAQ',
      contactHeading: 'Flagship Lab & Komunitas Lari',
    },
    checkoutSteps: ['Keranjang & Ukuran EU', 'Metode Pembayaran', 'Simulasi Bayar', 'Konfirmasi Order'],
    headerCtaLabel: 'Pilih Sepatu',
    heroPrimaryCta: 'Cek Stok Ukuran EU',
    heroSecondaryCta: 'Teknologi Sole',
    heroSecondaryTarget: 'demo-about',
    footerColumnTitles: {
      services: 'Footwear Categories',
      navigation: 'STRIDE Lab',
      info: 'Shipping, Returns & Store',
    },
    navMenu: [
      { label: 'Footwear', targetId: 'demo-workspace' },
      { label: 'Lab Tech', targetId: 'demo-about' },
      { label: 'Drops', targetId: 'demo-offers' },
      { label: 'Wear-Tests', targetId: 'demo-reviews' },
      { label: 'Size FAQ', targetId: 'demo-faq' },
    ],
  },

  // =========================================================================
  // 03. ELECTRONICS STORE — TECHNOVA Store
  // Futuristic flagship tech: Hero -> Flagship Catalog & Matrix -> Bundles -> Warranty Process -> Tech Reviews -> Gallery -> Support
  // =========================================================================
  elektronik: {
    slug: 'elektronik',
    headerVariant: 'electronics-dark-tech',
    heroVariant: 'electronics-futuristic-stage',
    reviewVariant: 'gear-verified-specs',
    footerVariant: 'ecommerce-retail-full',
    sectionOrder: ['workspace', 'offers', 'process', 'reviews', 'gallery', 'about', 'faq', 'contact'],
    sectionLabels: {
      offersHeading: 'Flagship Bundles & Care+ Protection',
      processHeading: 'Verifikasi Garansi & Pengiriman Berasuransi',
      reviewsHeading: 'Verified Tech Buyer Benchmarks',
      galleryHeading: 'Hardware Showcase & Setup Studio',
      aboutHeading: 'Authorized Flagship Partner',
      faqHeading: 'Garansi Resmi, Cicilan & Spesifikasi',
      contactHeading: 'Experience Store & Bantuan Teknis',
    },
    checkoutSteps: ['Perangkat & Garansi', 'Metode Pembayaran', 'Simulasi Bayar', 'Invoice & Serial'],
    headerCtaLabel: 'Bandingkan Unit',
    heroPrimaryCta: 'Eksplorasi Flagship',
    heroSecondaryCta: 'Paket Bundle',
    heroSecondaryTarget: 'demo-offers',
    footerColumnTitles: {
      services: 'Kategori Perangkat',
      navigation: 'Garansi & Layanan',
      info: 'Store & Pengiriman',
    },
    navMenu: [
      { label: 'Flagship', targetId: 'demo-workspace' },
      { label: 'Bundles', targetId: 'demo-offers' },
      { label: 'Garansi', targetId: 'demo-process' },
      { label: 'Reviews', targetId: 'demo-reviews' },
      { label: 'Support', targetId: 'demo-faq' },
    ],
  },

  // =========================================================================
  // 04. GROCERY & SUPERMARKET — FRESHMART
  // Functional daily grocery: Hero -> Weekly Fresh Bundles -> Live Market Aisles -> Cold-Chain Delivery -> Reviews -> Sourcing -> FAQ
  // =========================================================================
  supermarket: {
    slug: 'supermarket',
    headerVariant: 'grocery-market-utility',
    heroVariant: 'grocery-fresh-mosaic',
    reviewVariant: 'grocery-household-notes',
    footerVariant: 'ecommerce-retail-full',
    sectionOrder: ['offers', 'workspace', 'process', 'reviews', 'gallery', 'about', 'faq', 'contact'],
    sectionLabels: {
      offersHeading: 'Promo Segar Mingguan & Paket Hemat',
      processHeading: 'Dari Kebun ke Dapur dalam Slot 2 Jam',
      reviewsHeading: 'Kata Pelanggan Belanja Harian',
      galleryHeading: 'Kualitas Panen & Cold-Chain Kami',
      aboutHeading: 'Kemitraan Petani & Standar Kesegaran',
      faqHeading: 'Jadwal Kirim, Substitusi & FAQ',
      contactHeading: 'Hub Pengiriman & Bantuan Belanja',
    },
    checkoutSteps: ['Keranjang & Slot Kirim', 'Metode Pembayaran', 'Simulasi Bayar', 'Resi Pengiriman'],
    headerCtaLabel: 'Belanja Segar',
    heroPrimaryCta: 'Mulai Belanja Sekarang',
    heroSecondaryCta: 'Promo Mingguan',
    heroSecondaryTarget: 'demo-offers',
    footerColumnTitles: {
      services: 'Lorong Belanja',
      navigation: 'Info Pengiriman',
      info: 'Hub & Layanan Pelanggan',
    },
    navMenu: [
      { label: 'Promo', targetId: 'demo-offers' },
      { label: 'Belanja', targetId: 'demo-workspace' },
      { label: 'Pengiriman', targetId: 'demo-process' },
      { label: 'Ulasan', targetId: 'demo-reviews' },
      { label: 'Bantuan', targetId: 'demo-faq' },
    ],
  },

  // =========================================================================
  // 05. BEAUTY & SKINCARE — Lumina Botanica
  // Clean beauty atelier: Hero -> Interactive Skin Store -> Clinical Formula -> Ritual Steps -> Glow Gallery -> Skin Journal Reviews -> Sets
  // =========================================================================
  skincare: {
    slug: 'skincare',
    headerVariant: 'beauty-atelier-minimal',
    heroVariant: 'beauty-asymmetric-portrait',
    reviewVariant: 'fashion-editorial-stories',
    footerVariant: 'fashion-house-editorial',
    sectionOrder: ['workspace', 'about', 'process', 'gallery', 'reviews', 'offers', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Clean Science & Formulasi BPOM',
      processHeading: '4 Langkah Rutinitas Kulit Sehat',
      galleryHeading: 'Tekstur Formula & Ritual Harian',
      reviewsHeading: 'Skin Journal & Testimoni Simulasi',
      offersHeading: 'Curated Routine Bundles',
      faqHeading: 'Kandungan Aktif & Keamanan Kulit',
      contactHeading: 'Beauty Concierge & Flagship Bar',
    },
    checkoutSteps: ['Rutinitas & Produk', 'Metode Pembayaran', 'Simulasi Bayar', 'Bukti Pesanan'],
    headerCtaLabel: 'Temukan Formula',
    heroPrimaryCta: 'Cek Kebutuhan Kulit',
    heroSecondaryCta: 'Kandungan Aktif',
    heroSecondaryTarget: 'demo-about',
    footerColumnTitles: {
      services: 'Skincare Rituals',
      navigation: 'Lumina Lab',
      info: 'Care & Boutique',
    },
    navMenu: [
      { label: 'Shop', targetId: 'demo-workspace' },
      { label: 'Ingredients', targetId: 'demo-about' },
      { label: 'Ritual', targetId: 'demo-process' },
      { label: 'Reviews', targetId: 'demo-reviews' },
      { label: 'FAQ', targetId: 'demo-faq' },
    ],
  },

  // =========================================================================
  // 06. FURNITURE & HOME LIVING — KAYU Living
  // Spacious interior atelier: Hero -> Craftsmanship Story -> Interactive Showroom -> Spatial Gallery -> Bespoke Process -> Collector Reviews
  // =========================================================================
  furniture: {
    slug: 'furniture',
    headerVariant: 'furniture-architectural',
    heroVariant: 'furniture-interior-fullbleed',
    reviewVariant: 'fashion-editorial-stories',
    footerVariant: 'fashion-house-editorial',
    sectionOrder: ['about', 'workspace', 'gallery', 'process', 'reviews', 'offers', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Kayu Jati FSC & Kriya Arsitektural',
      galleryHeading: 'Ruang Hunian & Detail Material',
      processHeading: 'Alur Produksi Custom & Instalasi',
      reviewsHeading: 'Cerita Pemilik Rumah & Desainer',
      offersHeading: 'Paket Furnishing & Interior Proyek',
      faqHeading: 'Dimensi, Garansi Kayu & Pengiriman',
      contactHeading: 'Kunjungi Showroom & Studio Kayu',
    },
    checkoutSteps: ['Furnitur & Finishing', 'Metode Pembayaran', 'Simulasi Bayar', 'Invoice Produksi'],
    headerCtaLabel: 'Katalog Ruang',
    heroPrimaryCta: 'Jelajahi Koleksi Ruang',
    heroSecondaryCta: 'Kisah Pengrajin',
    heroSecondaryTarget: 'demo-about',
    footerColumnTitles: {
      services: 'Ruang & Koleksi',
      navigation: 'Studio KAYU',
      info: 'Showroom & Pengiriman',
    },
    navMenu: [
      { label: 'Craft', targetId: 'demo-about' },
      { label: 'Koleksi', targetId: 'demo-workspace' },
      { label: 'Ruang', targetId: 'demo-gallery' },
      { label: 'Proses', targetId: 'demo-process' },
      { label: 'Showroom', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 07. CAR REPAIR WORKSHOP — AutoSpeed Garage
  // Industrial technical workshop: Hero -> Service Packages -> Interactive Booking & History -> Pit-Lane Process -> Before/After Gallery -> Driver Reviews -> Garage Story -> FAQ
  // =========================================================================
  bengkel: {
    slug: 'bengkel',
    headerVariant: 'workshop-industrial-steel',
    heroVariant: 'workshop-industrial-cinematic',
    reviewVariant: 'workshop-service-records',
    footerVariant: 'automotive-workshop-pro',
    sectionOrder: ['offers', 'workspace', 'process', 'gallery', 'reviews', 'about', 'faq', 'contact'],
    sectionLabels: {
      offersHeading: 'Paket Servis Berkala & Diagnostik',
      processHeading: '4 Tahap Inspeksi & Pengerjaan Bay',
      galleryHeading: 'Workshop Bay & Hasil Pengerjaan',
      reviewsHeading: 'Ulasan Pemilik Kendaraan (Simulasi)',
      aboutHeading: 'Standar Bengkel Modern & OBD-II',
      faqHeading: 'Garansi Servis, Suku Cadang & FAQ',
      contactHeading: 'Lokasi Bengkel & Jam Operasional',
    },
    checkoutSteps: ['Kendaraan & Slot Bay', 'Metode Pembayaran', 'Simulasi Bayar', 'Work Order & Tiket'],
    headerCtaLabel: 'Booking Servis',
    heroPrimaryCta: 'Booking Jadwal Servis',
    heroSecondaryCta: 'Lihat Paket Servis',
    heroSecondaryTarget: 'demo-offers',
    footerColumnTitles: {
      services: 'Layanan Bengkel',
      navigation: 'Booking & Diagnostik',
      info: 'Lokasi & Jam Bengkel',
    },
    navMenu: [
      { label: 'Paket', targetId: 'demo-offers' },
      { label: 'Booking', targetId: 'demo-workspace' },
      { label: 'Proses', targetId: 'demo-process' },
      { label: 'Galeri', targetId: 'demo-gallery' },
      { label: 'Ulasan', targetId: 'demo-reviews' },
    ],
  },

  // =========================================================================
  // 08. CAR DETAILING — GlossPro Auto Care
  // Luxury dark auto spa: Hero -> Studio Finish Gallery -> Interactive Detailing Booking -> Multi-Layer Process -> VIP Membership -> Enthusiast Reviews
  // =========================================================================
  detailing: {
    slug: 'detailing',
    headerVariant: 'detailing-obsidian-specular',
    heroVariant: 'detailing-specular-studio',
    reviewVariant: 'workshop-service-records',
    footerVariant: 'automotive-workshop-pro',
    sectionOrder: ['gallery', 'workspace', 'process', 'offers', 'reviews', 'about', 'faq', 'contact'],
    sectionLabels: {
      galleryHeading: 'Mirror-Finish & 9H Ceramic Results',
      processHeading: 'Tahapan Paint Correction & Curing',
      offersHeading: 'Ceramic Tiers & VIP Auto Spa Pass',
      reviewsHeading: 'Ulasan Kolektor & Pemilik Mobil',
      aboutHeading: 'Dust-Free Studio & Sertifikasi Coating',
      faqHeading: 'Perawatan Coating & Pertanyaan Umum',
      contactHeading: 'Studio Bay & Jadwal Inspeksi Cat',
    },
    checkoutSteps: ['Ukuran Mobil & Paket', 'Metode Pembayaran', 'Simulasi Bayar', 'Reservasi Studio'],
    headerCtaLabel: 'Book Studio Bay',
    heroPrimaryCta: 'Hitung Paket Detailing',
    heroSecondaryCta: 'Galeri Kilau',
    heroSecondaryTarget: 'demo-gallery',
    footerColumnTitles: {
      services: 'Detailing & Coating',
      navigation: 'Studio GlossPro',
      info: 'Studio & Jam Layanan',
    },
    navMenu: [
      { label: 'Galeri', targetId: 'demo-gallery' },
      { label: 'Booking', targetId: 'demo-workspace' },
      { label: 'Proses', targetId: 'demo-process' },
      { label: 'VIP Pass', targetId: 'demo-offers' },
      { label: 'Ulasan', targetId: 'demo-reviews' },
    ],
  },

  // =========================================================================
  // 09. CAR RENTAL — DRIVEON Rent
  // Mobility search platform: Hero -> Interactive Fleet Calculator -> Rental Process -> Long-Term Deals -> Fleet Gallery -> Renter Reviews -> Standards -> FAQ
  // =========================================================================
  'rental-mobil': {
    slug: 'rental-mobil',
    headerVariant: 'rental-mobility-search',
    heroVariant: 'rental-fleet-search',
    reviewVariant: 'workshop-service-records',
    footerVariant: 'automotive-workshop-pro',
    sectionOrder: ['workspace', 'process', 'offers', 'reviews', 'gallery', 'about', 'faq', 'contact'],
    sectionLabels: {
      processHeading: '4 Langkah Sewa Cepat & Transparan',
      offersHeading: 'Paket Mingguan, Korporat & EV Ready',
      reviewsHeading: 'Pengalaman Penyewa Armada (Simulasi)',
      galleryHeading: 'Kondisi Kabin & Inspeksi Armada',
      aboutHeading: 'Armada < 3 Tahun & Asuransi All-Risk',
      faqHeading: 'Syarat Lepas Kunci, Deposit & FAQ',
      contactHeading: 'Pool Armada & Titik Serah Terima',
    },
    checkoutSteps: ['Armada & Durasi Sewa', 'Metode Pembayaran', 'Simulasi Bayar', 'Voucher & Kontrak'],
    headerCtaLabel: 'Cek Armada',
    heroPrimaryCta: 'Cari Armada Tersedia',
    heroSecondaryCta: 'Syarat & Alur Sewa',
    heroSecondaryTarget: 'demo-process',
    footerColumnTitles: {
      services: 'Kategori Armada',
      navigation: 'Layanan Sewa',
      info: 'Pool & Layanan 24/7',
    },
    navMenu: [
      { label: 'Armada', targetId: 'demo-workspace' },
      { label: 'Cara Sewa', targetId: 'demo-process' },
      { label: 'Promo', targetId: 'demo-offers' },
      { label: 'Ulasan', targetId: 'demo-reviews' },
      { label: 'Syarat', targetId: 'demo-faq' },
    ],
  },

  // =========================================================================
  // 10. AIRPORT TRANSFER — PRIME Transfer
  // Executive black-tie chauffeur: Hero -> Interactive Transfer Booking -> Executive Protocol -> Corporate Offers -> Arrival Process -> VIP Reviews -> Fleet Gallery
  // =========================================================================
  'airport-transfer': {
    slug: 'airport-transfer',
    headerVariant: 'transfer-executive-gold',
    heroVariant: 'transfer-chauffeur-panoramic',
    reviewVariant: 'corporate-executive-proof',
    footerVariant: 'travel-expedition-curated',
    sectionOrder: ['workspace', 'about', 'offers', 'process', 'reviews', 'gallery', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Protokol Chauffeur & Ketepatan 99.6%',
      offersHeading: 'Corporate Retainer & VIP Airport Tiers',
      processHeading: 'Pelacakan Penerbangan hingga Drop-Off',
      reviewsHeading: 'Testimoni Eksekutif & Korporasi',
      galleryHeading: 'Armada First-Class & Meet-and-Greet',
      faqHeading: 'Flight Delay, Bagasi & Kebijakan VIP',
      contactHeading: 'Desk Concierge & Layanan Bandara',
    },
    checkoutSteps: ['Penerbangan & Armada', 'Metode Pembayaran', 'Simulasi Bayar', 'Konfirmasi Chauffeur'],
    headerCtaLabel: 'Reservasi VIP',
    heroPrimaryCta: 'Pesan Antar-Jemput',
    heroSecondaryCta: 'Protokol Eksekutif',
    heroSecondaryTarget: 'demo-about',
    footerColumnTitles: {
      services: 'Bandara & Armada VIP',
      navigation: 'Protokol Layanan',
      info: 'Concierge 24 Jam',
    },
    navMenu: [
      { label: 'Reservasi', targetId: 'demo-workspace' },
      { label: 'Protokol', targetId: 'demo-about' },
      { label: 'Korporat', targetId: 'demo-offers' },
      { label: 'Testimoni', targetId: 'demo-reviews' },
      { label: 'Concierge', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 11. HOTEL & RESORT — GRAND ARUNA Resort
  // Soft luxury hospitality: Hero -> Room Availability & Suites -> Sanctuary Philosophy -> Property & Dining Gallery -> Exclusive Offers -> Guestbook Reviews -> Butler Process
  // =========================================================================
  'hotel-resort': {
    slug: 'hotel-resort',
    headerVariant: 'hotel-hospitality-crest',
    heroVariant: 'hotel-coastal-panorama',
    reviewVariant: 'hospitality-guestbook',
    footerVariant: 'hospitality-resort-luxury',
    sectionOrder: ['workspace', 'about', 'gallery', 'offers', 'reviews', 'process', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Sanctuary Tepi Laut & Fasilitas Resor',
      galleryHeading: 'Suites, Infinity Pool & Fine Dining',
      offersHeading: 'Exclusive Resort Privileges & Packages',
      reviewsHeading: 'Guestbook & Pengalaman Menginap',
      processHeading: 'Dari Reservasi hingga Personal Butler',
      faqHeading: 'Check-In, Antar-Jemput & Info Tamu',
      contactHeading: 'Lokasi Nusa Dua & Reservasi Resor',
    },
    checkoutSteps: ['Kamar & Detail Tamu', 'Metode Pembayaran', 'Simulasi Bayar', 'Voucher Menginap'],
    headerCtaLabel: 'Cek Ketersediaan',
    heroPrimaryCta: 'Cek Kamar & Tarif',
    heroSecondaryCta: 'Jelajahi Resor',
    heroSecondaryTarget: 'demo-gallery',
    footerColumnTitles: {
      services: 'Kamar & Fasilitas',
      navigation: 'Pengalaman Tamu',
      info: 'Properti & Reservasi',
    },
    navMenu: [
      { label: 'Suites', targetId: 'demo-workspace' },
      { label: 'Sanctuary', targetId: 'demo-about' },
      { label: 'Galeri', targetId: 'demo-gallery' },
      { label: 'Offers', targetId: 'demo-offers' },
      { label: 'Guestbook', targetId: 'demo-reviews' },
    ],
  },

  // =========================================================================
  // 12. VILLA & HOMESTAY — VILLA NATURE
  // Tropical private retreat: Hero -> Immersive Sanctuary Gallery -> Interactive Villa Calendar -> Curated Experiences -> Story -> Guest Retreat Stories -> Check-in Process
  // =========================================================================
  'villa-homestay': {
    slug: 'villa-homestay',
    headerVariant: 'villa-tropical-serene',
    heroVariant: 'villa-layered-sanctuary',
    reviewVariant: 'hospitality-guestbook',
    footerVariant: 'hospitality-resort-luxury',
    sectionOrder: ['gallery', 'workspace', 'offers', 'about', 'reviews', 'process', 'faq', 'contact'],
    sectionLabels: {
      galleryHeading: 'Koleksi Villa Privat & Pemandangan Alam',
      offersHeading: 'Floating Breakfast, Spa & Curated Stays',
      aboutHeading: 'Arsitektur Tropis & Privasi Penuh',
      reviewsHeading: 'Cerita Tamu di Villa Nature',
      processHeading: 'Private Check-In & Host Lokal',
      faqHeading: 'Privasi Kolam, Kebijakan & FAQ',
      contactHeading: 'Lokasi Ubud & Canggu Sanctuary',
    },
    checkoutSteps: ['Villa & Tanggal Inap', 'Metode Pembayaran', 'Simulasi Bayar', 'Konfirmasi Villa'],
    headerCtaLabel: 'Reservasi Villa',
    heroPrimaryCta: 'Cek Kalender Villa',
    heroSecondaryCta: 'Galeri Properti',
    heroSecondaryTarget: 'demo-gallery',
    footerColumnTitles: {
      services: 'Koleksi Villa',
      navigation: 'Pengalaman Ubud',
      info: 'Host & Lokasi Villa',
    },
    navMenu: [
      { label: 'Galeri', targetId: 'demo-gallery' },
      { label: 'Kalender', targetId: 'demo-workspace' },
      { label: 'Pengalaman', targetId: 'demo-offers' },
      { label: 'Cerita Tamu', targetId: 'demo-reviews' },
      { label: 'Lokasi', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 13. RESTAURANT — Nusantara Bistro
  // Gastronomy dining: Hero -> Interactive Menu & Table Reservation -> Chef's Story -> Culinary Gallery -> Tasting Offers -> Dining Reviews -> Kitchen Craft -> Location & Hours
  // =========================================================================
  restoran: {
    slug: 'restoran',
    headerVariant: 'restaurant-gastronomy',
    heroVariant: 'restaurant-culinary-fullwidth',
    reviewVariant: 'gastronomy-dining-critique',
    footerVariant: 'gastronomy-bistro-warm',
    sectionOrder: ['workspace', 'about', 'gallery', 'offers', 'reviews', 'process', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Kisah Chef & Rempah Nusantara',
      galleryHeading: 'Hidangan Signature & Suasana Ruang Makan',
      offersHeading: 'Chef Tasting Set & Private Dining',
      reviewsHeading: 'Ulasan Pengunjung & Pecinta Kuliner',
      processHeading: 'Dari Dapur Rempah ke Meja Anda',
      faqHeading: 'Halal, Alergi, Privat Room & FAQ',
      contactHeading: 'Lokasi Bistro & Jam Buka',
    },
    checkoutSteps: ['Pesanan Menu & Meja', 'Metode Pembayaran', 'Simulasi Bayar', 'Order & Reservasi'],
    headerCtaLabel: 'Reservasi Meja',
    heroPrimaryCta: 'Lihat Menu & Pesan',
    heroSecondaryCta: 'Kisah Dapur',
    heroSecondaryTarget: 'demo-about',
    footerColumnTitles: {
      services: 'Menu & Pengalaman',
      navigation: 'Reservasi & Info',
      info: 'Lokasi & Jam Buka',
    },
    navMenu: [
      { label: 'Menu', targetId: 'demo-workspace' },
      { label: 'Chef Story', targetId: 'demo-about' },
      { label: 'Suasana', targetId: 'demo-gallery' },
      { label: 'Ulasan', targetId: 'demo-reviews' },
      { label: 'Jam Buka', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 14. COFFEE SHOP — Kopi Seduh Jiwa
  // Artisan roastery: Hero -> Interactive Brew Bar & Loyalty -> Roastery Story -> Bean-to-Cup Process -> Brew Gallery -> Coffee Lover Reviews -> Roastery Bundles
  // =========================================================================
  kafe: {
    slug: 'kafe',
    headerVariant: 'cafe-roastery-artisan',
    heroVariant: 'cafe-roastery-story',
    reviewVariant: 'gastronomy-dining-critique',
    footerVariant: 'gastronomy-bistro-warm',
    sectionOrder: ['workspace', 'about', 'process', 'gallery', 'reviews', 'offers', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Single-Origin Roastery & Petani Lokal',
      processHeading: 'Small-Batch Roasting hingga Seduh',
      galleryHeading: 'Brew Bar, Espresso & Artisan Pastry',
      reviewsHeading: 'Catatan Penikmat Kopi (Simulasi)',
      offersHeading: 'Langganan Biji Kopi & Morning Bundles',
      faqHeading: 'Pickup Tanpa Antre, Oat Milk & Poin',
      contactHeading: 'Kedai Roastery & Jam Seduh',
    },
    checkoutSteps: ['Racikan & Pickup', 'Metode Pembayaran', 'Simulasi Bayar', 'Tiket Pickup Bar'],
    headerCtaLabel: 'Order Pickup',
    heroPrimaryCta: 'Racik Kopi Sekarang',
    heroSecondaryCta: 'Kisah Roastery',
    heroSecondaryTarget: 'demo-about',
    footerColumnTitles: {
      services: 'Brew Bar & Beans',
      navigation: 'Komunitas & Loyalty',
      info: 'Kedai & Jam Seduh',
    },
    navMenu: [
      { label: 'Brew Bar', targetId: 'demo-workspace' },
      { label: 'Roastery', targetId: 'demo-about' },
      { label: 'Proses', targetId: 'demo-process' },
      { label: 'Ulasan', targetId: 'demo-reviews' },
      { label: 'Kedai', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 15. TRAVEL AGENCY — EXPLORE Indonesia
  // Luxury destination agency: Hero -> Interactive Tour Packages -> Destination Gallery -> Private Escapes -> Journey Craft -> Traveler Stories -> Curators Story
  // =========================================================================
  'travel-agency': {
    slug: 'travel-agency',
    headerVariant: 'travel-luxury-voyage',
    heroVariant: 'travel-destination-cinematic',
    reviewVariant: 'traveler-field-journal',
    footerVariant: 'travel-expedition-curated',
    sectionOrder: ['workspace', 'gallery', 'offers', 'process', 'reviews', 'about', 'faq', 'contact'],
    sectionLabels: {
      galleryHeading: 'Destinasi Terkurasi Nusantara',
      offersHeading: 'Private Charter & Seasonal Escapes',
      processHeading: 'Cara Kami Merancang Perjalanan Anda',
      reviewsHeading: 'Traveler Stories & Jurnal Perjalanan',
      aboutHeading: 'Kurator Wisata Berlisensi ASITA',
      faqHeading: 'Itinerary, Asuransi & Kebijakan Trip',
      contactHeading: 'Konsultasi Rute & Travel Concierge',
    },
    checkoutSteps: ['Paket & Data Peserta', 'Metode Pembayaran', 'Simulasi Bayar', 'E-Ticket & Itinerary'],
    headerCtaLabel: 'Rencanakan Trip',
    heroPrimaryCta: 'Jelajahi Paket Wisata',
    heroSecondaryCta: 'Inspirasi Destinasi',
    heroSecondaryTarget: 'demo-gallery',
    footerColumnTitles: {
      services: 'Destinasi Unggulan',
      navigation: 'Layanan Perjalanan',
      info: 'Lisensi & Concierge',
    },
    navMenu: [
      { label: 'Paket', targetId: 'demo-workspace' },
      { label: 'Destinasi', targetId: 'demo-gallery' },
      { label: 'Private Trip', targetId: 'demo-offers' },
      { label: 'Jurnal', targetId: 'demo-reviews' },
      { label: 'Concierge', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 16. ADVENTURE TOUR — ADVENTURE X
  // Rugged outdoor expedition: Hero -> Interactive Expeditions & Gear -> Safety Protocol -> Field Gallery -> Guides & Basecamp -> Group Deals -> Explorer Reports
  // =========================================================================
  'adventure-tour': {
    slug: 'adventure-tour',
    headerVariant: 'adventure-expedition-bold',
    heroVariant: 'adventure-mountain-landscape',
    reviewVariant: 'traveler-field-journal',
    footerVariant: 'travel-expedition-curated',
    sectionOrder: ['workspace', 'process', 'gallery', 'about', 'offers', 'reviews', 'faq', 'contact'],
    sectionLabels: {
      processHeading: 'Protokol Keselamatan UIAA & Briefing',
      galleryHeading: 'Jalur Ekspedisi & Dokumentasi Lapangan',
      aboutHeading: 'Pemandu Bersertifikat APGI & Rescue',
      offersHeading: 'Kuota Grup, Corporate Outbound & Gear',
      reviewsHeading: 'Laporan Lapangan Penjelajah (Simulasi)',
      faqHeading: 'Tingkat Kesulitan, Gear & Keselamatan',
      contactHeading: 'Basecamp Ekspedisi & Koordinasi Tim',
    },
    checkoutSteps: ['Ekspedisi & Sewa Gear', 'Metode Pembayaran', 'Simulasi Bayar', 'Pass Keberangkatan'],
    headerCtaLabel: 'Kunci Kuota',
    heroPrimaryCta: 'Lihat Jadwal Ekspedisi',
    heroSecondaryCta: 'Standar Safety',
    heroSecondaryTarget: 'demo-process',
    footerColumnTitles: {
      services: 'Kategori Ekspedisi',
      navigation: 'Keselamatan & Gear',
      info: 'Basecamp & Jadwal',
    },
    navMenu: [
      { label: 'Ekspedisi', targetId: 'demo-workspace' },
      { label: 'Safety', targetId: 'demo-process' },
      { label: 'Galeri', targetId: 'demo-gallery' },
      { label: 'Guides', targetId: 'demo-about' },
      { label: 'Laporan', targetId: 'demo-reviews' },
    ],
  },

  // =========================================================================
  // 17. PROPERTY MARKETPLACE — Grand Horizon Property
  // Corporate property portal: Hero -> Interactive Portal & KPR -> Verified Legal Process -> Investment Deals -> Listings Gallery -> Buyer Reviews -> Advisory Story
  // =========================================================================
  properti: {
    slug: 'properti',
    headerVariant: 'property-search-corporate',
    heroVariant: 'property-featured-search',
    reviewVariant: 'corporate-executive-proof',
    footerVariant: 'education-corporate-structured',
    sectionOrder: ['workspace', 'process', 'offers', 'gallery', 'reviews', 'about', 'faq', 'contact'],
    sectionLabels: {
      processHeading: 'Verifikasi Legalitas SHM hingga Akad KPR',
      offersHeading: 'Program Bunga KPR & Properti Pilihan',
      galleryHeading: 'Portofolio Hunian & Aset Terverifikasi',
      reviewsHeading: 'Testimoni Pembeli & Investor Properti',
      aboutHeading: 'Jaringan Penasihat Properti & 12+ Bank',
      faqHeading: 'Proses KPR, Legalitas & Survei Lokasi',
      contactHeading: 'Kantor Pemasaran & Advisory Desk',
    },
    checkoutSteps: ['Unit & Jadwal Survei', 'Metode Pembayaran', 'Simulasi Bayar', 'Tanda Terima Booking'],
    headerCtaLabel: 'Jadwalkan Survei',
    heroPrimaryCta: 'Cari & Hitung KPR',
    heroSecondaryCta: 'Alur Legalitas',
    heroSecondaryTarget: 'demo-process',
    footerColumnTitles: {
      services: 'Kategori Properti',
      navigation: 'KPR & Legalitas',
      info: 'Kantor Advisory',
    },
    navMenu: [
      { label: 'Listing', targetId: 'demo-workspace' },
      { label: 'Alur KPR', targetId: 'demo-process' },
      { label: 'Promo', targetId: 'demo-offers' },
      { label: 'Testimoni', targetId: 'demo-reviews' },
      { label: 'Kontak', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 18. PROPERTY DEVELOPER — HORIZON Residence
  // Architectural township: Hero -> Masterplan Vision -> Interactive Site Plan & Construction -> Show-Unit Gallery -> Handover Process -> Early-Bird Offers -> Resident Proof
  // =========================================================================
  'developer-properti': {
    slug: 'developer-properti',
    headerVariant: 'developer-architectural-dark',
    heroVariant: 'developer-masterplan-arch',
    reviewVariant: 'corporate-executive-proof',
    footerVariant: 'education-corporate-structured',
    sectionOrder: ['about', 'workspace', 'gallery', 'process', 'offers', 'reviews', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Masterplan Kawasan Hijau 45 Hektar',
      galleryHeading: 'Show Unit, Danau & Lanskap Arsitektur',
      processHeading: 'Tahapan NUP, Konstruksi & Serah Terima',
      offersHeading: 'Skema Bayar Developer & Early-Bird',
      reviewsHeading: 'Ulasan Penghuni & Investor Tahap Awal',
      faqHeading: 'Sertifikat, Progres Bangun & Skema Bayar',
      contactHeading: 'Marketing Gallery & Private Viewing',
    },
    checkoutSteps: ['Kavling & Skema Bayar', 'Metode Pembayaran', 'Simulasi Bayar', 'Konfirmasi NUP/Unit'],
    headerCtaLabel: 'Private Viewing',
    heroPrimaryCta: 'Eksplorasi Site Plan',
    heroSecondaryCta: 'Visi Masterplan',
    heroSecondaryTarget: 'demo-about',
    footerColumnTitles: {
      services: 'Cluster & Tipe Unit',
      navigation: 'Masterplan & Progres',
      info: 'Marketing Gallery',
    },
    navMenu: [
      { label: 'Masterplan', targetId: 'demo-about' },
      { label: 'Site Plan', targetId: 'demo-workspace' },
      { label: 'Show Unit', targetId: 'demo-gallery' },
      { label: 'Progres', targetId: 'demo-process' },
      { label: 'Gallery', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 19. MEDICAL CLINIC — MEDICARE Clinic
  // Accessible healthcare: Hero -> Interactive Doctor Booking -> Clinical Accreditation -> Patient Care Flow -> MCU Packages -> Clinic Gallery -> Patient Feedback
  // =========================================================================
  'klinik-medis': {
    slug: 'klinik-medis',
    headerVariant: 'clinic-medical-accessible',
    heroVariant: 'clinic-healthcare-calm',
    reviewVariant: 'clinical-patient-care',
    footerVariant: 'healthcare-clinic-trust',
    sectionOrder: ['workspace', 'about', 'process', 'offers', 'reviews', 'gallery', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Akreditasi Paripurna & Tim Spesialis',
      processHeading: 'Alur Kunjungan Cepat Tanpa Antre Lama',
      offersHeading: 'Paket Medical Check-Up & Vaksinasi',
      reviewsHeading: 'Pengalaman Pasien (Data Simulasi)',
      galleryHeading: 'Ruang Periksa, Lab & Farmasi Modern',
      faqHeading: 'Asuransi, Jadwal Dokter & Pertanyaan Pasien',
      contactHeading: '4 Cabang Klinik & Informasi Layanan',
    },
    checkoutSteps: ['Pasien & Jadwal Dokter', 'Metode Pembayaran', 'Simulasi Bayar', 'Nomor Antrean'],
    headerCtaLabel: 'Buat Janji Dokter',
    heroPrimaryCta: 'Booking Jadwal Dokter',
    heroSecondaryCta: 'Paket MCU',
    heroSecondaryTarget: 'demo-offers',
    footerColumnTitles: {
      services: 'Poliklinik & Medis',
      navigation: 'Dokter & Antrean',
      info: 'Cabang & Jam Praktik',
    },
    navMenu: [
      { label: 'Jadwal Dokter', targetId: 'demo-workspace' },
      { label: 'Tentang', targetId: 'demo-about' },
      { label: 'Paket MCU', targetId: 'demo-offers' },
      { label: 'Pasien', targetId: 'demo-reviews' },
      { label: 'Cabang', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 20. DENTAL CLINIC — DENTALUX
  // Clean aesthetic dentistry: Hero -> Treatment Packages -> Interactive Dental Booking -> Digital 3D Sterile Process -> Smile Studio Gallery -> Patient Comfort -> Dentists Story
  // =========================================================================
  'klinik-gigi': {
    slug: 'klinik-gigi',
    headerVariant: 'dental-studio-clean',
    heroVariant: 'dental-aesthetic-studio',
    reviewVariant: 'clinical-patient-care',
    footerVariant: 'healthcare-clinic-trust',
    sectionOrder: ['offers', 'workspace', 'process', 'gallery', 'reviews', 'about', 'faq', 'contact'],
    sectionLabels: {
      offersHeading: 'Paket Perawatan Gigi & Smile Makeover',
      processHeading: 'Scan 3D Intraoral & Sterilisasi Class-B',
      galleryHeading: 'Ruang Perawatan & Teknologi Digital',
      reviewsHeading: 'Ulasan Kenyamanan Pasien (Simulasi)',
      aboutHeading: 'Dokter Gigi Estetis & Pendekatan Painless',
      faqHeading: 'Scaling, Veneer, Aligner & FAQ Gigi',
      contactHeading: 'Studio DENTALUX & Jadwal Kunjungan',
    },
    checkoutSteps: ['Treatment & Dokter', 'Metode Pembayaran', 'Simulasi Bayar', 'Konfirmasi Jadwal'],
    headerCtaLabel: 'Book Dental Care',
    heroPrimaryCta: 'Pilih Perawatan Gigi',
    heroSecondaryCta: 'Paket Smile Care',
    heroSecondaryTarget: 'demo-offers',
    footerColumnTitles: {
      services: 'Perawatan Gigi',
      navigation: 'Dokter & Teknologi',
      info: 'Studio & Jam Layanan',
    },
    navMenu: [
      { label: 'Paket', targetId: 'demo-offers' },
      { label: 'Booking', targetId: 'demo-workspace' },
      { label: 'Teknologi', targetId: 'demo-process' },
      { label: 'Galeri', targetId: 'demo-gallery' },
      { label: 'Pasien', targetId: 'demo-reviews' },
    ],
  },

  // =========================================================================
  // 21. ONLINE COURSE — SKILLUP Academy
  // Modern SaaS EdTech LMS: Hero -> Interactive LMS Catalog & Quiz -> Learning Path Process -> Career Track Bundles -> Alumni Outcomes -> Platform Gallery -> Mentors Story
  // =========================================================================
  'kursus-online': {
    slug: 'kursus-online',
    headerVariant: 'course-saas-learning',
    heroVariant: 'course-lms-platform',
    reviewVariant: 'student-outcome-cards',
    footerVariant: 'education-corporate-structured',
    sectionOrder: ['workspace', 'process', 'offers', 'reviews', 'gallery', 'about', 'faq', 'contact'],
    sectionLabels: {
      processHeading: 'Belajar Interaktif, Kuis & Sertifikat ID',
      offersHeading: 'Career Track & Corporate Team Pass',
      reviewsHeading: 'Cerita Alumni & Dampak Karier (Simulasi)',
      galleryHeading: 'Cuplikan Dashboard LMS & Live Project',
      aboutHeading: 'Kurikulum Praktisi & Mentor Industri',
      faqHeading: 'Akses Seumur Hidup, Sertifikat & FAQ',
      contactHeading: 'Student Support & Kemitraan Kampus',
    },
    checkoutSteps: ['Kursus & Data Peserta', 'Metode Pembayaran', 'Simulasi Bayar', 'Akses LMS Aktif'],
    headerCtaLabel: 'Mulai Belajar',
    heroPrimaryCta: 'Coba Kelas & Kuis',
    heroSecondaryCta: 'Alur Sertifikasi',
    heroSecondaryTarget: 'demo-process',
    footerColumnTitles: {
      services: 'Track Pembelajaran',
      navigation: 'Platform & Mentor',
      info: 'Student Support',
    },
    navMenu: [
      { label: 'Katalog', targetId: 'demo-workspace' },
      { label: 'Alur Belajar', targetId: 'demo-process' },
      { label: 'Bundles', targetId: 'demo-offers' },
      { label: 'Alumni', targetId: 'demo-reviews' },
      { label: 'FAQ', targetId: 'demo-faq' },
    ],
  },

  // =========================================================================
  // 22. LANGUAGE & TRAINING CENTER — GLOBAL Learning
  // International academic center: Hero -> Interactive Placement Test & Classes -> Methodology -> Level Progression -> Intensive Programs -> Campus Gallery -> Alumni Scores
  // =========================================================================
  'kursus-bahasa': {
    slug: 'kursus-bahasa',
    headerVariant: 'language-academic-intl',
    heroVariant: 'language-academy-split',
    reviewVariant: 'student-outcome-cards',
    footerVariant: 'education-corporate-structured',
    sectionOrder: ['workspace', 'about', 'process', 'offers', 'reviews', 'gallery', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Metode Komunikatif & Pengajar Native',
      processHeading: 'Placement Test hingga Target Skor IELTS',
      offersHeading: 'Program Intensif, Korporat & Hybrid',
      reviewsHeading: 'Testimoni Peserta & Pencapaian Skor',
      galleryHeading: 'Suasana Kelas Kecil & Sesi Speaking',
      faqHeading: 'Placement Test, Jadwal & Sertifikat',
      contactHeading: 'Kampus & Layanan Admisi Siswa',
    },
    checkoutSteps: ['Program & Jadwal Kelas', 'Metode Pembayaran', 'Simulasi Bayar', 'Bukti Pendaftaran'],
    headerCtaLabel: 'Placement Test',
    heroPrimaryCta: 'Ikuti Placement Test',
    heroSecondaryCta: 'Program Bahasa',
    heroSecondaryTarget: 'demo-offers',
    footerColumnTitles: {
      services: 'Program Bahasa',
      navigation: 'Akademik & Jadwal',
      info: 'Kampus & Admisi',
    },
    navMenu: [
      { label: 'Placement', targetId: 'demo-workspace' },
      { label: 'Metode', targetId: 'demo-about' },
      { label: 'Program', targetId: 'demo-offers' },
      { label: 'Alumni', targetId: 'demo-reviews' },
      { label: 'Admisi', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 23. WEDDING ORGANIZER — EVERAFTER Wedding
  // Romantic editorial atelier: Hero -> Real-Wedding Portfolio Gallery -> Interactive Packages & Budget -> Bespoke Story -> Planning Timeline -> Couple Stories -> Seasonal Offers
  // =========================================================================
  'wedding-organizer': {
    slug: 'wedding-organizer',
    headerVariant: 'wedding-romantic-centered',
    heroVariant: 'wedding-romantic-framed',
    reviewVariant: 'romantic-couple-letters',
    footerVariant: 'fashion-house-editorial',
    sectionOrder: ['gallery', 'workspace', 'about', 'process', 'reviews', 'offers', 'faq', 'contact'],
    sectionLabels: {
      galleryHeading: 'Curated Celebrations & Editorial Styling',
      aboutHeading: 'Merangkai Kisah dengan Sentuhan Personal',
      processHeading: 'Linimasa Persiapan hingga Hari Bahagia',
      reviewsHeading: 'Couple Stories & Ucapan Pasangan',
      offersHeading: 'Signature Packages & Intimate Dates',
      faqHeading: 'Vendor, Timeline & Pertanyaan Pasangan',
      contactHeading: 'Private Atelier & Jadwal Konsultasi',
    },
    checkoutSteps: ['Paket & Estimasi Tamu', 'Metode Pembayaran', 'Simulasi Bayar', 'Booking Tanggal'],
    headerCtaLabel: 'Hitung Budget',
    heroPrimaryCta: 'Susun Paket Wedding',
    heroSecondaryCta: 'Portofolio Pernikahan',
    heroSecondaryTarget: 'demo-gallery',
    footerColumnTitles: {
      services: 'Wedding Suites',
      navigation: 'EVERAFTER Atelier',
      info: 'Atelier & Private Consultation',
    },
    navMenu: [
      { label: 'Portfolio', targetId: 'demo-gallery' },
      { label: 'Packages', targetId: 'demo-workspace' },
      { label: 'Philosophy', targetId: 'demo-about' },
      { label: 'Couples', targetId: 'demo-reviews' },
      { label: 'Atelier', targetId: 'demo-contact' },
    ],
  },

  // =========================================================================
  // 24. EVENT VENUE — GRAND HALL
  // Grand corporate convention center: Hero -> Interactive Ballroom & Floorplans -> Production Specs -> Venue Gallery -> Corporate Packages -> Event Process -> Organizer Proof
  // =========================================================================
  'event-venue': {
    slug: 'event-venue',
    headerVariant: 'venue-convention-grand',
    heroVariant: 'venue-grand-ballroom',
    reviewVariant: 'corporate-executive-proof',
    footerVariant: 'education-corporate-structured',
    sectionOrder: ['workspace', 'about', 'gallery', 'offers', 'process', 'reviews', 'faq', 'contact'],
    sectionLabels: {
      aboutHeading: 'Spesifikasi Ballroom, Akustik & 1 Gbps',
      galleryHeading: 'Ballroom, Auditorium & Executive Suites',
      offersHeading: 'Paket Konferensi, Gala & Full-Day Meeting',
      processHeading: 'Survei Ruang, Technical Rider & Eksekusi',
      reviewsHeading: 'Ulasan Penyelenggara & Klien Korporat',
      faqHeading: 'Kapasitas Layout, AV & Catering FAQ',
      contactHeading: 'Venue Sales Office & Site Inspection',
    },
    checkoutSteps: ['Ruang, Layout & AV', 'Metode Pembayaran', 'Simulasi Bayar', 'Konfirmasi Venue'],
    headerCtaLabel: 'Reservasi Ruang',
    heroPrimaryCta: 'Cek Ruang & Layout',
    heroSecondaryCta: 'Galeri Hall',
    heroSecondaryTarget: 'demo-gallery',
    footerColumnTitles: {
      services: 'Ballroom & Ruang',
      navigation: 'AV, Catering & Rider',
      info: 'Sales Office & Lokasi',
    },
    navMenu: [
      { label: 'Spaces', targetId: 'demo-workspace' },
      { label: 'Specs', targetId: 'demo-about' },
      { label: 'Gallery', targetId: 'demo-gallery' },
      { label: 'Packages', targetId: 'demo-offers' },
      { label: 'Reviews', targetId: 'demo-reviews' },
    ],
  },
};

export function getDemoArchitectureBlueprint(slug: string): DemoArchitectureBlueprint {
  return DEMO_ARCHITECTURE_BLUEPRINTS[slug] || DEMO_ARCHITECTURE_BLUEPRINTS['toko-baju'];
}
