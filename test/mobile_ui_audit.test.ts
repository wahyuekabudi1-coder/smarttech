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
assert.ok(
  header.includes('data-testid="technology-accent-strip"') &&
    header.includes('h-[6px] w-full flex overflow-hidden') &&
    header.includes('TECH_SIGNATURE_SEGMENTS') &&
    header.includes("clipPath: 'polygon(") &&
    header.includes("detail: 'circuit'"),
  'Header must render asymmetric diagonal multi-segment Technology Signature Bar with micro-circuit details directly below header boundary'
);
for (const techColor of ['#2563EB', '#06B6D4', '#0D9488', '#6366F1', '#7C3AED', '#38BDF8']) {
  assert.ok(
    header.includes(techColor),
    `Technology Signature Bar must include required palette color ${techColor}`
  );
}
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
assert.ok(hero.includes('flex-col sm:flex-row') && hero.includes('min-h-[48px]'), 'Hero CTAs must stack cleanly on mobile');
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

console.log('✅ All Mobile UI/UX Audit & Header/Logo assertions passed!');
