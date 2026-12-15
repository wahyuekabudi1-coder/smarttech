/**
 * Smart Tech Digital Indonesia — Image Optimization & Brand Asset Helpers
 *
 * - Provides stable brand logo versioning (eliminates Date.now() cache-busting on page load).
 * - Resolves pre-generated responsive WebP variants & srcSet for local demo and portfolio images.
 * - Generates responsive srcSet widths for Unsplash demo photography.
 * - Preserves original JPG/PNG fallbacks for 100% browser and legacy compatibility.
 */

export const DEFAULT_LOGO_VERSION = 1;
export const LOGO_VERSION_STORAGE_KEY = 'smarttech_logo_version';
export const LOGO_URL_STORAGE_KEY = 'smarttech_logo_url';
export const BRAND_LOGO_PATH = '/images/smart-tech-logo.png';
export const BRAND_LOGO_FALLBACK_PATH = '/smart-tech-logo.png';

let activeBrandLogoUrl: string | null = null;

export function isValidBrandLogoUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return false;
  return trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed);
}

export function getActiveBrandLogoUrl(): string | null {
  if (activeBrandLogoUrl) return activeBrandLogoUrl;
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(LOGO_URL_STORAGE_KEY);
    if (isValidBrandLogoUrl(stored) && stored !== BRAND_LOGO_PATH) {
      activeBrandLogoUrl = stored;
      return stored;
    }
  } catch {
    // Ignore storage restriction
  }
  return null;
}

export function setActiveBrandLogoUrl(url: string | null): void {
  const clean = isValidBrandLogoUrl(url) && url !== BRAND_LOGO_PATH ? url.trim() : null;
  activeBrandLogoUrl = clean;
  if (typeof window === 'undefined') return;
  try {
    if (clean) {
      window.localStorage.setItem(LOGO_URL_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(LOGO_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

export function getInitialLogoVersion(): number {
  if (typeof window === 'undefined') return DEFAULT_LOGO_VERSION;
  try {
    const stored = window.localStorage.getItem(LOGO_VERSION_STORAGE_KEY);
    if (stored) {
      const parsed = Number(stored);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage restriction in private/iframe browsers
  }
  return DEFAULT_LOGO_VERSION;
}

export function persistLogoVersion(version: number): void {
  if (typeof window === 'undefined') return;
  if (!Number.isFinite(version) || version <= 0) return;
  try {
    window.localStorage.setItem(LOGO_VERSION_STORAGE_KEY, String(version));
  } catch {
    // Ignore storage restriction
  }
}

export function getBrandLogoSrc(
  logoVersion: number = DEFAULT_LOGO_VERSION,
  defaultLocalPath: string = BRAND_LOGO_PATH
): string {
  const dynamicUrl = getActiveBrandLogoUrl();
  if (dynamicUrl) {
    return dynamicUrl;
  }
  const safeVersion = Number.isFinite(logoVersion) && logoVersion > 0 ? logoVersion : DEFAULT_LOGO_VERSION;
  return `${defaultLocalPath}?v=${safeVersion}`;
}

export function getBrandLogoFallbackSrc(logoVersion: number = DEFAULT_LOGO_VERSION): string {
  const safeVersion = Number.isFinite(logoVersion) && logoVersion > 0 ? logoVersion : DEFAULT_LOGO_VERSION;
  return `${BRAND_LOGO_FALLBACK_PATH}?v=${safeVersion}`;
}

export function applyBrandLogoFallback(
  img: HTMLImageElement,
  logoVersion: number = DEFAULT_LOGO_VERSION
): void {
  const safeVersion = Number.isFinite(logoVersion) && logoVersion > 0 ? logoVersion : DEFAULT_LOGO_VERSION;
  const step = Number(img.dataset.fallbackStep || '0');
  if (step === 0 && !img.src.includes(BRAND_LOGO_PATH)) {
    // If remote R2/custom logo fails, fall back first to canonical /images/smart-tech-logo.png
    img.dataset.fallbackStep = '1';
    img.src = `${BRAND_LOGO_PATH}?v=${safeVersion}`;
    return;
  }
  if (step < 2) {
    img.dataset.fallbackStep = '2';
    img.dataset.fallbackApplied = '1';
    img.src = getBrandLogoFallbackSrc(safeVersion);
  }
}

export interface LocalOptimizedAssetMeta {
  webpSrcSet: string;
  width: number;
  height: number;
  defaultSizes: string;
}

function buildDemoWebpEntry(
  folder: 'boutique' | 'mobile',
  baseName: string,
  fullWidth: number,
  fullHeight: number,
  defaultSizes: string
): LocalOptimizedAssetMeta {
  const prefix = `/images/demo/${folder}/opt/${baseName}`;
  return {
    webpSrcSet: `${prefix}-480w.webp 480w, ${prefix}-800w.webp 800w, ${prefix}-1200w.webp ${fullWidth}w`,
    width: fullWidth,
    height: fullHeight,
    defaultSizes,
  };
}

const BOUTIQUE_PORTRAIT_SIZES = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 33vw';
const HERO_SIZES = '100vw';
const MOBILE_DEMO_SIZES = '(max-width: 640px) 94vw, (max-width: 1024px) 48vw, 600px';

export const LOCAL_OPTIMIZED_IMAGE_MANIFEST: Record<string, LocalOptimizedAssetMeta> = {
  // ÉLANE Boutique (11 local images — 1 landscape hero + 10 portrait couture shots)
  '/images/demo/boutique/elane_hero_editorial_1797127873114.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_hero_editorial_1797127873114',
    1200,
    670,
    HERO_SIZES
  ),
  '/images/demo/boutique/elane_chinese_groom_family_1797128544700.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_chinese_groom_family_1797128544700',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_chinese_imperial_qipao_1797127873780.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_chinese_imperial_qipao_1797127873780',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_family_burgundy_1797128544198.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_family_burgundy_1797128544198',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_family_champagne_1797128544810.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_family_champagne_1797128544810',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_groom_suit_1797128541685.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_groom_suit_1797128541685',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_party_burgundy_gown_1797127872179.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_party_burgundy_gown_1797127872179',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_party_sequin_dress_1797127874177.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_party_sequin_dress_1797127874177',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_wedding_bridal_gown_1797127874655.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_wedding_bridal_gown_1797127874655',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_wedding_couple_1797128539465.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_wedding_couple_1797128539465',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),
  '/images/demo/boutique/elane_wedding_reception_dress_1797127873745.jpg': buildDemoWebpEntry(
    'boutique',
    'elane_wedding_reception_dress_1797127873745',
    896,
    1200,
    BOUTIQUE_PORTRAIT_SIZES
  ),

  // Mobile App Demos (4 local images)
  '/images/demo/mobile/marketplace_app_showcase_1797130703584.jpg': buildDemoWebpEntry(
    'mobile',
    'marketplace_app_showcase_1797130703584',
    1200,
    896,
    MOBILE_DEMO_SIZES
  ),
  '/images/demo/mobile/tumpang_food_culinary_1797130704154.jpg': buildDemoWebpEntry(
    'mobile',
    'tumpang_food_culinary_1797130704154',
    1200,
    896,
    MOBILE_DEMO_SIZES
  ),
  '/images/demo/mobile/tumpang_niaga_umkm_1797130705960.jpg': buildDemoWebpEntry(
    'mobile',
    'tumpang_niaga_umkm_1797130705960',
    1200,
    896,
    MOBILE_DEMO_SIZES
  ),
  '/images/demo/mobile/tumpanggo_app_showcase_1797130702453.jpg': buildDemoWebpEntry(
    'mobile',
    'tumpanggo_app_showcase_1797130702453',
    1200,
    896,
    MOBILE_DEMO_SIZES
  ),

  // Portfolio local screenshot
  '/screen.png': {
    webpSrcSet: '/images/opt/screen.webp 274w',
    width: 274,
    height: 1600,
    defaultSizes: '(max-width: 768px) 100vw, 50vw',
  },
};

export interface ResolvedResponsiveImage {
  webpSrcSet?: string;
  imgSrcSet?: string;
  sizes: string;
  fallbackSrc: string;
  width?: number;
  height?: number;
}

function normalizeLocalAssetKey(rawSrc: string): string {
  const clean = rawSrc.split('?')[0].split('#')[0].trim();
  if (clean.startsWith('/public/images/')) {
    return clean.replace(/^\/public/, '');
  }
  return clean;
}

function buildUnsplashResponsiveSrcSet(rawSrc: string): string | null {
  try {
    const parsed = new URL(rawSrc);
    if (parsed.hostname !== 'images.unsplash.com') return null;

    const widths = [480, 800, 1200];
    const entries = widths.map((w) => {
      const candidate = new URL(parsed.toString());
      candidate.searchParams.set('auto', 'format');
      candidate.searchParams.set('fit', 'crop');
      candidate.searchParams.set('w', String(w));
      candidate.searchParams.set('q', w <= 480 ? '76' : '80');
      return `${candidate.toString()} ${w}w`;
    });
    return entries.join(', ');
  } catch {
    return null;
  }
}

function buildExternalVariantsSrcSet(variants?: Record<string, string>): string | null {
  if (!variants || typeof variants !== 'object') return null;
  const parsedEntries: Array<{ width: number; url: string }> = [];
  for (const [key, url] of Object.entries(variants)) {
    if (!url || typeof url !== 'string') continue;
    const match = key.match(/^(\d+)w$/i);
    if (!match) continue;
    const width = Number(match[1]);
    if (Number.isFinite(width) && width > 0) {
      parsedEntries.push({ width, url });
    }
  }
  if (parsedEntries.length === 0) return null;
  parsedEntries.sort((a, b) => a.width - b.width);
  return parsedEntries.map((entry) => `${entry.url} ${entry.width}w`).join(', ');
}

export function resolveResponsiveImage(
  src: string,
  customSizes?: string,
  externalVariants?: Record<string, string>
): ResolvedResponsiveImage | null {
  if (!src || typeof src !== 'string') return null;

  const externalSrcSet = buildExternalVariantsSrcSet(externalVariants);
  if (externalSrcSet) {
    return {
      webpSrcSet: externalSrcSet,
      sizes: customSizes || '(max-width: 640px) 94vw, (max-width: 1024px) 50vw, 800px',
      fallbackSrc: src,
    };
  }

  const normalizedKey = normalizeLocalAssetKey(src);
  const localMeta = LOCAL_OPTIMIZED_IMAGE_MANIFEST[normalizedKey];
  if (localMeta) {
    return {
      webpSrcSet: localMeta.webpSrcSet,
      sizes: customSizes || localMeta.defaultSizes,
      fallbackSrc: normalizedKey,
      width: localMeta.width,
      height: localMeta.height,
    };
  }

  if (src.startsWith('https://images.unsplash.com/')) {
    const unsplashSrcSet = buildUnsplashResponsiveSrcSet(src);
    if (unsplashSrcSet) {
      return {
        imgSrcSet: unsplashSrcSet,
        sizes: customSizes || '(max-width: 640px) 94vw, (max-width: 1024px) 50vw, 800px',
        fallbackSrc: src,
      };
    }
  }

  return null;
}
