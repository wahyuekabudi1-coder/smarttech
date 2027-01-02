export interface DemoCategoryOption {
  key: string;
  labelId: string;
  labelEn: string;
  slugs: string[];
}

export const DEMO_CATEGORY_OPTIONS: DemoCategoryOption[] = [
  {
    key: 'fashion-boutique',
    labelId: 'Fashion Rental & Boutique (Élane Boutique)',
    labelEn: 'Fashion Rental & Boutique (Élane Boutique)',
    slugs: ['fashion-boutique', 'elane-boutique', 'fashion-rental'],
  },
  {
    key: 'retail-ecommerce',
    labelId: 'Retail & E-Commerce (Toko Baju, Sepatu, Elektronik, Skincare, Furniture)',
    labelEn: 'Retail & E-Commerce (Apparel, Shoes, Electronics, Skincare, Furniture)',
    slugs: ['toko-baju', 'fashion-store', 'toko-sepatu', 'elektronik', 'supermarket', 'skincare', 'furniture'],
  },
  {
    key: 'automotive-workshop',
    labelId: 'Otomotif & Bengkel (Bengkel, Detailing)',
    labelEn: 'Automotive & Workshop (Auto Repair, Detailing)',
    slugs: ['bengkel', 'detailing'],
  },
  {
    key: 'transportation-rental',
    labelId: 'Transportasi & Rental (Rental Mobil, Airport Transfer)',
    labelEn: 'Transportation & Rental (Car Rental, Airport Transfer)',
    slugs: ['rental-mobil', 'airport-transfer'],
  },
  {
    key: 'hotel-hospitality',
    labelId: 'Hotel & Hospitality (Hotel Resort, Villa Homestay)',
    labelEn: 'Hotel & Hospitality (Hotel Resort, Villa Homestay)',
    slugs: ['hotel-resort', 'villa-homestay'],
  },
  {
    key: 'food-beverage',
    labelId: 'Kuliner & F&B (Restoran, Kafe)',
    labelEn: 'Food & Beverage (Restaurant, Coffee Shop)',
    slugs: ['restoran', 'kafe'],
  },
  {
    key: 'travel-tourism',
    labelId: 'Travel & Wisata (Travel Agency, Adventure Tour)',
    labelEn: 'Travel & Tourism (Travel Agency, Adventure Tour)',
    slugs: ['travel-agency', 'adventure-tour'],
  },
  {
    key: 'property-real-estate',
    labelId: 'Properti & Real Estat (Properti, Developer Properti)',
    labelEn: 'Property & Real Estate (Property Portal, Developer)',
    slugs: ['properti', 'developer-properti', 'company-profile'],
  },
  {
    key: 'health-wellness',
    labelId: 'Kesehatan & Klinik (Klinik Medis, Klinik Gigi)',
    labelEn: 'Healthcare & Clinic (Medical Clinic, Dental Clinic)',
    slugs: ['klinik-medis', 'klinik-gigi'],
  },
  {
    key: 'education-learning',
    labelId: 'Pendidikan & Kursus (Kursus Online, Kursus Bahasa)',
    labelEn: 'Education & Learning (Online Course, Language Training)',
    slugs: ['kursus-online', 'kursus-bahasa'],
  },
  {
    key: 'event-venue',
    labelId: 'Event & Pernikahan (Wedding Organizer, Event Venue)',
    labelEn: 'Events & Venues (Wedding Organizer, Event Venue)',
    slugs: ['wedding-organizer', 'wedding', 'event-venue', 'event', 'venue-event'],
  },
  {
    key: 'mobile-super-app',
    labelId: 'Demo Aplikasi · Local Super App (TumpangGo)',
    labelEn: 'Mobile App Demo · Local Super App (TumpangGo)',
    slugs: ['tumpanggo', 'tumpang-go', 'local-super-app', 'tumpanggo-app'],
  },
  {
    key: 'mobile-marketplace',
    labelId: 'Demo Aplikasi · Marketplace & E-Commerce',
    labelEn: 'Mobile App Demo · Marketplace & E-Commerce',
    slugs: ['marketplace-app', 'marketplace-ecommerce', 'ecommerce-app', 'marketplace-mobile'],
  },
  {
    key: 'mobile-smartpos',
    labelId: 'Demo Aplikasi · POS & Accounting (SMARTPOS)',
    labelEn: 'Mobile App Demo · POS & Accounting (SMARTPOS)',
    slugs: ['smartpos', 'smart-pos', 'pos-accounting'],
  },
];

const SLUG_TO_CATEGORY_MAP = new Map<string, DemoCategoryOption>();
const KEY_TO_CATEGORY_MAP = new Map<string, DemoCategoryOption>();

for (const opt of DEMO_CATEGORY_OPTIONS) {
  KEY_TO_CATEGORY_MAP.set(opt.key, opt);
  for (const s of opt.slugs) {
    SLUG_TO_CATEGORY_MAP.set(s.toLowerCase(), opt);
  }
}

export function getDemoCategoryOptionByKey(rawKey?: string | null): DemoCategoryOption | undefined {
  if (!rawKey) return undefined;
  const normalized = rawKey.trim().toLowerCase();
  const byKey = KEY_TO_CATEGORY_MAP.get(normalized);
  if (byKey) return byKey;
  const bySlug = SLUG_TO_CATEGORY_MAP.get(normalized);
  if (bySlug) return bySlug;
  return DEMO_CATEGORY_OPTIONS.find(
    (opt) =>
      opt.labelId.toLowerCase() === normalized || opt.labelEn.toLowerCase() === normalized
  );
}

export function getDemoCategoryForSlug(slug?: string | null): DemoCategoryOption | undefined {
  if (!slug) return undefined;
  return SLUG_TO_CATEGORY_MAP.get(slug.trim().toLowerCase());
}

export function doesDemoCategoryMatchSlug(
  codeDemoCategory: string | undefined | null,
  targetSlug: string,
  targetCategoryLabel?: string
): boolean {
  if (!codeDemoCategory || !codeDemoCategory.trim()) {
    return false;
  }
  const codeOpt = getDemoCategoryOptionByKey(codeDemoCategory);
  const targetOpt = getDemoCategoryForSlug(targetSlug);
  if (codeOpt && targetOpt) {
    return codeOpt.key === targetOpt.key;
  }
  const normalizedCode = codeDemoCategory.trim().toLowerCase();
  if (normalizedCode === targetSlug.trim().toLowerCase()) {
    return true;
  }
  if (targetCategoryLabel && normalizedCode === targetCategoryLabel.trim().toLowerCase()) {
    return true;
  }
  return false;
}
