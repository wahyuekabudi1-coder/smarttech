/**
 * Navigation UI/UX Audit Verification Suite
 *
 * Verifies all navigation consistency, arrow directionality, dropdown/accordion rotation,
 * CSS icon cascade safety, breadcrumb coverage, and responsive navigation fixes across
 * Smart Tech Digital Indonesia.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relPath: string) => fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');

console.log('1. Verifying Tailwind v4 Material Symbols cascade & alignment normalization...');
const indexCss = read('src/index.css');
assert.ok(
  indexCss.includes('font-size: revert-layer;'),
  'src/index.css must use font-size: revert-layer so Tailwind text-* classes work on Material Symbols icons'
);
assert.ok(
  indexCss.includes("font-feature-settings: 'liga' 1;"),
  'src/index.css must enforce standard ligature font-feature-settings on Material Symbols icons'
);
assert.ok(
  indexCss.includes('display: inline-flex;') && indexCss.includes('align-items: center;'),
  'src/index.css must vertically center Material Symbols icons'
);
console.log('   ✓ Global icon cascade & vertical alignment verified');

console.log('2. Verifying Header menu order, route sync, dropdown chevrons, and responsive fit...');
const headerCode = read('src/components/public/Header.tsx');
const appCode = read('src/App.tsx');

assert.ok(
  headerCode.includes('currentPath?: string;'),
  'Header must accept currentPath prop to sync active navigation immediately on pushState navigation'
);
assert.ok(
  appCode.includes('currentPath={cleanPath}'),
  'App.tsx must pass currentPath={cleanPath} to Header'
);
assert.ok(
  headerCode.includes('ChevronDown') &&
    headerCode.includes('ArrowRight') &&
    headerCode.includes('ChevronRight') &&
    headerCode.includes('Menu') &&
    headerCode.includes('X'),
  'Header must render navigation arrows, chevrons, and mobile toggles via lucide-react SVGs'
);
assert.ok(
  !headerCode.includes('expand_more') && !headerCode.includes('arrow_forward'),
  'Header must not rely on Material Symbols text ligatures for dropdown chevrons or CTA arrows'
);
assert.ok(
  headerCode.includes('rotate-180') && headerCode.includes('rotate-0'),
  'Header dropdown chevrons must rotate strictly between rotate-0 (down/closed) and rotate-180 (up/open)'
);
assert.ok(
  headerCode.includes('lg:gap-3 xl:gap-6'),
  'Header desktop nav must tighten spacing at 1024px laptop viewports to avoid crowding/clipping'
);
assert.ok(
  headerCode.includes('max-w-[calc(100vw-2rem)]'),
  'Header dropdown panel must stay bounded within viewport width'
);

const homeIdx = headerCode.indexOf("label: 'Home'");
const servicesIdx = headerCode.indexOf("label: 'Services'");
const pricingIdx = headerCode.indexOf("label: 'Pricing'");
const demosIdx = headerCode.indexOf("label: 'Demo Website & Aplikasi'");
const aboutIdx = headerCode.indexOf("label: 'About Us'");
assert.ok(
  homeIdx > -1 &&
    servicesIdx > homeIdx &&
    pricingIdx > servicesIdx &&
    demosIdx > pricingIdx &&
    aboutIdx > demosIdx,
  'Header primary menu order must remain Home -> Services -> Pricing -> Demo Website & Aplikasi -> About Us'
);
console.log('   ✓ Header structure, route sync, chevron orientation, and responsive fit verified');

console.log('3. Verifying Footer terminology harmonization and icon alignment...');
const footerCode = read('src/components/public/Footer.tsx');
assert.ok(
  footerCode.includes('About Us') && footerCode.includes('Consultation'),
  'Footer navigation labels must align with Header terminology (About Us, Consultation)'
);
assert.ok(
  footerCode.includes('ArrowRight') && !footerCode.includes('arrow_forward'),
  'Footer forward CTA links must use lucide-react ArrowRight'
);
assert.ok(
  footerCode.includes('info@smarttechindo.com') &&
    footerCode.includes('copyrightClicks >= 10 && copyrightClicks <= 13'),
  'Footer official email and hidden portal quick-access trigger must be preserved'
);
console.log('   ✓ Footer terminology, icons, and brand constraints verified');

console.log('4. Verifying all dropdowns, accordions, and collapsibles obey closed=down / open=up...');
const collapsibleFiles = [
  'src/components/public/ServicesCategoryPage.tsx',
  'src/components/public/PricingSection.tsx',
  'src/components/public/MobileAppPricingSection.tsx',
  'src/components/public/DigitalMarketingPricingSection.tsx',
  'src/components/public/DemoAccessGate.tsx',
];
for (const file of collapsibleFiles) {
  const src = read(file);
  assert.ok(
    src.includes('ChevronDown'),
    `${file} must use lucide-react ChevronDown for collapsible toggles`
  );
  assert.ok(
    src.includes('rotate-180') && src.includes('rotate-0'),
    `${file} must rotate ChevronDown from rotate-0 (down) when closed to rotate-180 (up) when open`
  );
  assert.ok(
    src.includes('aria-expanded='),
    `${file} must expose aria-expanded state on collapsible triggers`
  );
  assert.ok(
    !src.includes('expand_more') && !src.includes('expand_less'),
    `${file} must not use Material Symbols text expand_more/expand_less`
  );
}
console.log('   ✓ All 5 collapsible/FAQ components verified');

console.log('5. Verifying zero inverted arrows across public, portal, admin, and boutique demo...');
const noLegacyArrowFiles = [
  'src/App.tsx',
  'src/components/public/Header.tsx',
  'src/components/public/Footer.tsx',
  'src/components/public/Hero.tsx',
  'src/components/public/ServicesSection.tsx',
  'src/components/public/ServicesCategoryPage.tsx',
  'src/components/public/PricingSection.tsx',
  'src/components/public/MobileAppPricingSection.tsx',
  'src/components/public/DigitalMarketingPricingSection.tsx',
  'src/components/public/DemoShowcaseSection.tsx',
  'src/components/public/AboutSection.tsx',
  'src/components/public/InquirySection.tsx',
  'src/components/public/PrivacyPolicyView.tsx',
  'src/components/public/DemoAccessGate.tsx',
  'src/components/public/ProcessTestimonialsSection.tsx',
  'src/components/public/TestimonialsSection.tsx',
  'src/components/public/ServiceDetailModal.tsx',
  'src/components/public/PortfolioDetailModal.tsx',
  'src/components/public/PortalQuickAccessPanel.tsx',
  'src/components/common/PortalAccessInfoModal.tsx',
  'src/components/portal/PortalLogin.tsx',
  'src/components/admin/AdminLogin.tsx',
];
for (const file of noLegacyArrowFiles) {
  const src = read(file);
  assert.ok(
    !src.includes('arrow_forward') &&
      !src.includes('arrow_back') &&
      !src.includes('arrow_outward') &&
      !src.includes('chevron_left') &&
      !src.includes('chevron_right'),
    `${file} must use lucide-react SVG icons instead of Material Symbols arrow/chevron ligatures`
  );
}

const elaneFooter = read('src/components/elane-boutique/ElaneFooter.tsx');
assert.ok(
  !elaneFooter.includes('Return to Smart Tech Portfolio →'),
  'ElaneFooter Return button must NOT use an inverted right-pointing arrow'
);
assert.ok(
  elaneFooter.includes('ArrowLeft') && elaneFooter.includes('Return to Smart Tech Portfolio'),
  'ElaneFooter Return button must use left-pointing ArrowLeft'
);
console.log('   ✓ All directional arrows (back=left, next=right, return=left) verified');

console.log('6. Verifying semantic PageBreadcrumb coverage across dedicated pages...');
const breadcrumbComp = read('src/components/common/PageBreadcrumb.tsx');
assert.ok(
  breadcrumbComp.includes('aria-label="Breadcrumb"') && breadcrumbComp.includes('ChevronRight'),
  'PageBreadcrumb must render semantic Breadcrumb nav with right-pointing ChevronRight separators'
);
for (const pageFile of [
  'src/App.tsx',
  'src/components/public/ServicesCategoryPage.tsx',
  'src/components/public/PricingSection.tsx',
  'src/components/public/MobileAppPricingSection.tsx',
  'src/components/public/DigitalMarketingPricingSection.tsx',
  'src/components/public/DemoShowcaseSection.tsx',
  'src/components/public/AboutSection.tsx',
  'src/components/public/PrivacyPolicyView.tsx',
]) {
  assert.ok(
    read(pageFile).includes('PageBreadcrumb'),
    `${pageFile} must integrate PageBreadcrumb for clear page hierarchy`
  );
}
console.log('   ✓ Breadcrumb navigation verified across all dedicated pages');

console.log('7. Verifying AdminLayout mobile sticky header alignment and PortalDashboard scrollable tabs...');
const adminLayout = read('src/components/admin/AdminLayout.tsx');
assert.ok(
  adminLayout.includes('h-16 safe-top') && adminLayout.includes('sticky top-16 md:top-0'),
  'AdminLayout mobile sticky header (h-16) and breadcrumb topbar (top-16) must align without 4px overlap'
);
assert.ok(
  adminLayout.includes('ChevronRight') && adminLayout.includes('Menu') && adminLayout.includes('X'),
  'AdminLayout must use lucide-react ChevronRight breadcrumb separator and Menu/X drawer toggles'
);

const portalDash = read('src/components/portal/PortalDashboard.tsx');
assert.ok(
  portalDash.includes('overflow-x-auto') && portalDash.includes('whitespace-nowrap shrink-0'),
  'PortalDashboard navigation tabs must scroll smoothly on mobile without wrapping or overflow'
);
console.log('   ✓ AdminLayout & PortalDashboard responsive navigation verified');

console.log('8. Verifying Pass 2 deep audit: desktop hover-click guard, demo shells, boutique header, and full-repo arrow scan...');
assert.ok(
  headerCode.includes('hoverOpenedAtRef'),
  'Header must guard desktop hover-to-click dropdown toggle so clicking right after hover does not immediately close the menu'
);

for (const demoCollapsibleFile of [
  'src/components/demo/shared/DemoPrimitives.tsx',
  'src/components/demo/shared/DemoFullWebsiteShell.tsx',
  'src/components/demo/health/HealthDemos.tsx',
  'src/components/elane-boutique/ElaneHeader.tsx',
]) {
  const src = read(demoCollapsibleFile);
  assert.ok(
    src.includes('ChevronDown') && src.includes('rotate-180') && src.includes('rotate-0'),
    `${demoCollapsibleFile} must use lucide-react ChevronDown with explicit rotate-0 (down/closed) and rotate-180 (up/open)`
  );
}

const walkTsx = (dir: string): string[] => {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsx(full));
    } else if (entry.isFile() && full.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
};

const legacyNavLigatureRegex =
  />\s*(arrow_back|arrow_forward|arrow_outward|arrow_upward|arrow_downward|expand_more|expand_less|chevron_left|chevron_right)\s*</;

const allTsxFiles = walkTsx(path.join(process.cwd(), 'src'));
const offenders: string[] = [];
for (const absFile of allTsxFiles) {
  const content = fs.readFileSync(absFile, 'utf8');
  if (legacyNavLigatureRegex.test(content)) {
    offenders.push(path.relative(process.cwd(), absFile));
  }
}
assert.deepEqual(
  offenders,
  [],
  `Found remaining Material Symbols arrow/chevron/expand ligatures in: ${offenders.join(', ')}`
);
console.log(`   ✓ Scanned ${allTsxFiles.length} TSX files across src/ — zero legacy arrow/chevron ligatures remain`);

console.log('\nALL NAVIGATION UI/UX AUDIT CHECKS PASSED.');
