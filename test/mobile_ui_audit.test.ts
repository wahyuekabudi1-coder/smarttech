import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (relPath: string) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

console.log('Running Mobile UI/UX Audit & Header/Logo Fix verification...');

// 1. Global CSS mobile foundations
const css = read('src/index.css');
assert.match(css, /box-sizing:\s*border-box/, 'Global border-box rule must exist');
assert.match(css, /overflow-x:\s*clip/, 'Global horizontal overflow clip must exist');
assert.match(css, /scroll-padding-top:\s*5rem/, 'scroll-padding-top must offset fixed header');
assert.match(css, /env\(safe-area-inset-top/, 'Safe-area top inset utility must exist');
assert.match(
  css,
  /@media\s*\(max-width:\s*639px\)[\s\S]*font-size:\s*16px/,
  'Mobile form inputs must use 16px font-size to prevent iOS Safari auto-zoom'
);

// 2. Header, Deep Navy / Midnight Blue Theme, Technology Signature Bar & Official Logo Mobile Integrity
const header = read('src/components/public/Header.tsx');
assert.ok(
  header.includes("data-scrolled={isScrolled ? 'true' : 'false'}"),
  'Header must track scroll elevation state via data-scrolled'
);
assert.ok(
  header.includes('fixed top-0 left-0 right-0 w-full z-40 safe-top bg-gradient-to-r from-[#0B1433] via-[#172554] to-[#111D47]'),
  'Header must use Deep Navy with Midnight Blue gradient across top and scroll states'
);
const techStriping = read('src/components/public/HeaderTechStriping.tsx');
assert.ok(
  header.includes('<HeaderTechStriping />') &&
    techStriping.includes('data-testid="technology-accent-strip"') &&
    techStriping.includes('data-testid="tech-strip-desktop"') &&
    techStriping.includes('data-testid="tech-strip-tablet"') &&
    techStriping.includes('data-testid="tech-strip-mobile"') &&
    techStriping.includes('overflow-hidden'),
  'Header must render responsive Wave Network + Digital Circuit HeaderTechStriping directly below header boundary with overflow protection'
);
for (const brandColor of ['#070E26', '#0B1433', '#2563EB', '#38BDF8', '#00D2D3', '#06B6D4']) {
  assert.ok(
    techStriping.includes(brandColor),
    `HeaderTechStriping must use existing SmartTech brand palette color ${brandColor}`
  );
}
assert.match(
  css,
  /@media\s*\(prefers-reduced-motion:\s*reduce\)/,
  'Striping animations must respect prefers-reduced-motion'
);
assert.ok(
  !header.includes('bg-navy/95') && !header.includes('backdrop-blur'),
  'Header must not use semi-transparent backdrop-blur that washes out the logo on scroll'
);

// Verify official logo <img> has zero destructive CSS filters/opacity/blend modes
const logoImgMatch = header.match(/<img[\s\S]*?smart-tech-logo\.png[\s\S]*?\/>/);
assert.ok(logoImgMatch, 'Official smart-tech-logo.png <img> must exist in Header');
const logoImgTag = logoImgMatch[0];
assert.ok(
  !/opacity-|invert|brightness-|contrast-|mix-blend-/.test(logoImgTag),
  'Official logo <img> must not have opacity, invert, filter, or mix-blend classes'
);
assert.ok(
  header.includes('h-9 w-9 rounded-lg bg-[#172554]'),
  'Official logo must sit inside fixed-size solid #172554 emblem tile to preserve contrast on both dark & scrolled white headers'
);

// Verify 320px-430px header anti-collision + 44x44px touch target + scroll lock + backdrop
assert.ok(
  header.includes('hidden sm:inline-flex'),
  'Top-bar Consultation CTA must hide below sm (<640px) so mobile header never overflows 320px-430px'
);
assert.ok(
  header.includes('min-w-[44px] min-h-[44px] w-11 h-11'),
  'Mobile hamburger button must satisfy >=44x44px touch target'
);
assert.ok(
  header.includes("document.body.style.overflow = 'hidden'"),
  'Opening mobile drawer must lock background body scroll'
);
assert.ok(
  header.includes('onClick={() => setMobileMenuOpen(false)}'),
  'Mobile drawer must support tap-outside backdrop close'
);
assert.ok(
  header.includes('w-full min-h-[48px]'),
  'Mobile drawer must expose full-width >=48px Consultation CTA'
);

// 3. Logo integrity on white-header secondary pages (DemoAccessGate & PrivacyPolicyView)
for (const rel of ['src/components/public/DemoAccessGate.tsx', 'src/components/public/PrivacyPolicyView.tsx']) {
  const src = read(rel);
  assert.ok(
    !src.includes('/api/logo'),
    `${rel} must not request nonexistent /api/logo endpoint`
  );
  assert.ok(
    src.includes('/images/smart-tech-logo.png'),
    `${rel} must load official /images/smart-tech-logo.png`
  );
  assert.ok(
    src.includes('bg-[#172554]'),
    `${rel} must wrap light-silver official logo in solid #172554 contrast tile on white header`
  );
}

// 4. Button overflow & mobile stacking across public sections and mobile demos
const hero = read('src/components/public/Hero.tsx');
assert.ok(
  hero.includes('flex flex-wrap items-center gap-3') &&
    hero.includes('w-auto max-w-full min-h-[44px] sm:min-h-[48px]') &&
    !hero.includes('w-full sm:w-auto'),
  'Hero CTAs must use proportional auto-width sizing on mobile without full-width edge-to-edge stretching'
);
assert.ok(
  hero.includes('#FFFFFF') && hero.includes('#EFF6FF') && hero.includes('#E0F7FF'),
  'Hero must use bright futuristic white / ice-blue / soft-cyan background layers'
);
assert.ok(
  hero.includes('/images/smart-tech-logo.png') && !/opacity-|invert|brightness-|contrast-|mix-blend-/.test(hero.match(/<img[\s\S]*?brandLogoSrc[\s\S]*?\/>/)?.[0] || ''),
  'Hero 3D Laptop & Smartphone showcase must render official untouched smart-tech-logo.png without filters'
);

const showcase = read('src/components/public/DemoShowcaseSection.tsx');
assert.ok(
  showcase.includes('grid grid-cols-2 sm:inline-flex'),
  'DemoShowcaseSection 2-category switcher must fit cleanly within 320px width'
);
assert.ok(
  !showcase.includes('Lihat Semua Demo (25 Website & 2 Aplikasi)') ||
    !showcase.match(/whitespace-nowrap[^>]*>[\s\S]{0,80}Lihat Semua Demo/),
  'Long showcase footer CTA must not force whitespace-nowrap overflow'
);

for (const rel of [
  'src/components/public/PricingSection.tsx',
  'src/components/public/MobileAppPricingSection.tsx',
  'src/components/public/DigitalMarketingPricingSection.tsx',
  'src/components/public/ServicesCategoryPage.tsx',
]) {
  const src = read(rel);
  assert.ok(
    src.includes('grid grid-cols-1 sm:inline-flex'),
    `${rel} 3-line switcher must stack on mobile (<640px) instead of overflowing horizontally`
  );
}

const about = read('src/components/public/AboutSection.tsx');
assert.ok(
  about.includes('grid grid-cols-3 sm:inline-flex'),
  'AboutSection ecosystem switcher must stay bounded inside 320px viewport'
);

const marketplace = read('src/components/mobile-demos/MarketplaceApp.tsx');
assert.ok(
  marketplace.includes('grid grid-cols-3 sm:inline-flex'),
  'MarketplaceApp 3-role switcher must stay bounded inside 320px viewport'
);

// 5. CRM / Admin mobile header & dropdown bounds
const adminLayout = read('src/components/admin/AdminLayout.tsx');
assert.ok(adminLayout.includes('safe-top'), 'AdminLayout mobile header must respect safe-top');
assert.ok(
  adminLayout.includes('min-w-[44px] min-h-[44px]'),
  'AdminLayout mobile controls must meet >=44x44px touch target'
);
assert.ok(
  adminLayout.includes('w-[min(22rem,calc(100vw-2rem))]'),
  'AdminLayout notification dropdown must stay within 320px-375px viewport bounds'
);

// 6. Website-Wide Technology Visual Theme Alignment (One Theme, Distinct Motifs per Section)
const motifs = read('src/components/public/TechVisualMotifs.tsx');
for (const exportName of [
  'export const DigitalFlow',
  'export const GeometricTechAccent',
  'export const CircuitPattern',
  'export const NetworkNodes',
  'export const PrecisionCircuitFrame',
  'export const MinimalDigitalLines',
  'export const SoftNetwork',
  'export const TechnologyWave',
  'export const SubtleCircuitFooter',
]) {
  assert.ok(motifs.includes(exportName), `TechVisualMotifs must export ${exportName}`);
}

// Verify decorative safety & responsive desktop/tablet/mobile compositions
assert.ok(
  motifs.includes('aria-hidden="true"') &&
    motifs.includes('pointer-events-none') &&
    motifs.includes('hidden lg:block') &&
    motifs.includes('hidden sm:block lg:hidden') &&
    motifs.includes('block sm:hidden'),
  'TechVisualMotifs must provide pointer-events-none, aria-hidden, and dedicated Desktop/Tablet/Mobile SVG compositions'
);

// Verify strict brand palette lock inside TechVisualMotifs.tsx (no off-brand hex colors)
const ALLOWED_TECH_MOTIF_HEXES = new Set([
  '#070E26',
  '#0B1433',
  '#172554',
  '#171E24',
  '#1D4ED8',
  '#2563EB',
  '#2F70F2',
  '#60A5FA',
  '#93C5FD',
  '#00D2D3',
  '#06B6D4',
  '#38BDF8',
  '#BAE6FD',
  '#E0F2FE',
  '#FFFFFF',
]);
const motifHexMatches = motifs.match(/#[0-9A-Fa-f]{6}\b/g) || [];
assert.ok(motifHexMatches.length > 0, 'TechVisualMotifs must use SmartTech brand colors');
for (const hex of motifHexMatches) {
  assert.ok(
    ALLOWED_TECH_MOTIF_HEXES.has(hex.toUpperCase()),
    `Off-brand hex color ${hex} detected in TechVisualMotifs.tsx`
  );
}

// Verify CSS reduced-motion rule covers all new subtle motif animations
assert.ok(
  css.includes('.tech-motif-flow-slow') &&
    css.includes('.tech-motif-flow-medium') &&
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.tech-motif-flow-slow[\s\S]*\.tech-motif-flow-medium/.test(
      css
    ),
  'Global CSS must pause .tech-motif-flow-slow and .tech-motif-flow-medium under prefers-reduced-motion: reduce'
);

// Verify unique section motif mapping across all public pages and sections
const sectionMotifChecks: Array<[string, string[]]> = [
  ['src/components/public/Hero.tsx', ['<DigitalFlow />']],
  ['src/components/public/EngineeringBanner.tsx', ['<NetworkNodes variant="banner" />']],
  [
    'src/components/public/DemoShowcaseSection.tsx',
    ['<PrecisionCircuitFrame variant="section" />', '<PrecisionCircuitFrame variant="card-corners" />', '<TechnologyWave surface="light" />'],
  ],
  [
    'src/components/public/ServicesSection.tsx',
    [
      '<CircuitPattern variant="section" />',
      '<CircuitPattern variant="card-web" />',
      '<CircuitPattern variant="card-mobile" />',
      '<CircuitPattern variant="card-marketing" />',
      '<CircuitPattern variant="connector" />',
    ],
  ],
  ['src/components/public/PricingSection.tsx', ['<MinimalDigitalLines variant="light" />']],
  [
    'src/components/public/ProcessTestimonialsSection.tsx',
    ['<SoftNetwork variant="section" />', '<SoftNetwork variant="process-rail" />'],
  ],
  ['src/components/public/TestimonialsSection.tsx', ['<SoftNetwork variant="section" />']],
  ['src/components/public/Footer.tsx', ['<SubtleCircuitFooter />']],
  [
    'src/components/public/AboutSection.tsx',
    ['<GeometricTechAccent', '<NetworkNodes variant="editorial" />', '<TechnologyWave surface="dark" />'],
  ],
  [
    'src/components/public/PortfolioSection.tsx',
    ['<PrecisionCircuitFrame variant="section" />', '<PrecisionCircuitFrame variant="card-corners" />'],
  ],
  [
    'src/components/public/ServicesCategoryPage.tsx',
    ['<CircuitPattern variant="hero-dark" />', '<TechnologyWave surface="dark" />'],
  ],
  ['src/components/public/MobileAppPricingSection.tsx', ['<MinimalDigitalLines variant="dark" />']],
  ['src/components/public/DigitalMarketingPricingSection.tsx', ['<MinimalDigitalLines variant="light" />']],
  ['src/components/public/InquirySection.tsx', ['<TechnologyWave surface="light" />']],
  ['src/App.tsx', ['<TechnologyWave surface="dark" />']],
];

for (const [relPath, tokens] of sectionMotifChecks) {
  const src = read(relPath);
  for (const token of tokens) {
    assert.ok(src.includes(token), `${relPath} must mount ${token}`);
  }
}

// 7. Responsive Size & Layout Optimization (Proportional CTAs, Modals, Toast, Floating Controls, Fluid Typography)
assert.ok(
  !/button\s*\{[^}]*width:\s*100%/.test(css),
  'Global CSS must not force width: 100% on all buttons'
);
assert.ok(
  css.includes('--text-hero: clamp(') &&
    css.includes('.type-h4') &&
    css.includes('.type-caption'),
  'Global CSS must maintain fluid clamp() typography tokens and .type-h4/.type-caption utilities'
);

for (const relPath of [
  'src/components/public/Hero.tsx',
  'src/components/public/DemoShowcaseSection.tsx',
  'src/components/public/AboutSection.tsx',
  'src/components/public/ServicesCategoryPage.tsx',
  'src/components/public/PricingSection.tsx',
  'src/components/public/DemoAccessGate.tsx',
  'src/components/public/InquirySection.tsx',
]) {
  const src = read(relPath);
  assert.ok(
    src.includes('w-auto max-w-full'),
    `${relPath} must use proportional w-auto max-w-full sizing for mobile CTAs`
  );
  assert.ok(
    !/<(?:button|a)\b[^>]*w-full sm:w-auto/.test(src),
    `${relPath} must not contain blanket w-full sm:w-auto stretching on CTA buttons or links`
  );
}

const appSrc = read('src/App.tsx');
assert.ok(
  appSrc.includes('w-auto max-w-full min-h-[44px] sm:min-h-[48px]'),
  'App.tsx portfolio CTA banner must use proportional auto-width mobile buttons'
);

for (const modalRel of [
  'src/components/public/PortfolioDetailModal.tsx',
  'src/components/public/ServiceDetailModal.tsx',
]) {
  const src = read(modalRel);
  assert.ok(
    src.includes('max-h-[90dvh] overflow-y-auto') &&
      src.includes('min-w-[44px] min-h-[44px]'),
    `${modalRel} must enforce max-h-[90dvh] overflow-y-auto viewport containment and 44x44px close touch target`
  );
}

const ownerModal = read('src/components/public/OwnerQuickDemoModal.tsx');
assert.ok(
  ownerModal.includes('max-h-[90dvh]') && ownerModal.includes('min-w-[44px] min-h-[44px]'),
  'OwnerQuickDemoModal must use dynamic viewport height max-h-[90dvh] and 44x44px close button'
);

const toastSrc = read('src/components/common/Toast.tsx');
assert.ok(
  toastSrc.includes('left-3 right-3 sm:left-auto') &&
    toastSrc.includes('max-w-[calc(100vw-1.5rem)]'),
  'Toast container must stay within 320px-430px mobile viewport bounds without horizontal overflow'
);

const floatingSupport = read('src/components/public/FloatingCustomerSupport.tsx');
assert.ok(
  floatingSupport.includes('hidden sm:block') &&
    floatingSupport.includes('min-h-[44px] min-w-[44px]'),
  'FloatingCustomerSupport must keep mobile trigger compact and panel close target >=44x44px'
);

console.log('✅ All Mobile UI/UX Audit, Header/Logo, Technology Theme & Responsive Size Optimization assertions passed!');


