import { DEMO_PROFILES_PART_1 } from './demoWebsiteProfilesPart1';
import { DEMO_PROFILES_PART_2 } from './demoWebsiteProfilesPart2';
import type { DemoFullWebsiteProfile } from './demoFullWebsiteTypes';

export * from './demoFullWebsiteTypes';

export const DEMO_FULL_PROFILES: Record<string, DemoFullWebsiteProfile> = {
  ...DEMO_PROFILES_PART_1,
  ...DEMO_PROFILES_PART_2,
};

export function getDemoFullProfile(slug: string): DemoFullWebsiteProfile {
  return DEMO_FULL_PROFILES[slug] || DEMO_PROFILES_PART_1['toko-baju'];
}
