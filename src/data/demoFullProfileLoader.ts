import type { DemoFullWebsiteProfile } from './demoFullWebsiteTypes';

const PART_1_SLUGS = new Set([
  'toko-baju',
  'toko-sepatu',
  'elektronik',
  'supermarket',
  'skincare',
  'furniture',
  'bengkel',
  'detailing',
  'rental-mobil',
  'airport-transfer',
  'hotel-resort',
  'villa-homestay',
]);

const PART_2_SLUGS = new Set([
  'restoran',
  'kafe',
  'travel-agency',
  'adventure-tour',
  'properti',
  'developer-properti',
  'klinik-medis',
  'klinik-gigi',
  'kursus-online',
  'kursus-bahasa',
  'wedding-organizer',
  'event-venue',
]);

const loadedProfilesCache = new Map<string, DemoFullWebsiteProfile>();

export function getCachedDemoFullProfile(slug: string): DemoFullWebsiteProfile | null {
  return loadedProfilesCache.get(slug) || null;
}

export async function loadDemoFullProfile(slug: string): Promise<DemoFullWebsiteProfile> {
  const cached = loadedProfilesCache.get(slug);
  if (cached) return cached;

  if (PART_2_SLUGS.has(slug)) {
    const mod = await import('./demoWebsiteProfilesPart2');
    for (const [k, v] of Object.entries(mod.DEMO_PROFILES_PART_2)) {
      loadedProfilesCache.set(k, v);
    }
    const resolved = mod.DEMO_PROFILES_PART_2[slug];
    if (resolved) return resolved;
  }

  const mod1 = await import('./demoWebsiteProfilesPart1');
  for (const [k, v] of Object.entries(mod1.DEMO_PROFILES_PART_1)) {
    loadedProfilesCache.set(k, v);
  }
  if (PART_1_SLUGS.has(slug) && mod1.DEMO_PROFILES_PART_1[slug]) {
    return mod1.DEMO_PROFILES_PART_1[slug];
  }
  return mod1.DEMO_PROFILES_PART_1['toko-baju'];
}
