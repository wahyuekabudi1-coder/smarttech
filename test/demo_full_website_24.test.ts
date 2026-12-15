import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEMO_LIST } from '../src/data/demoWebsites';
import {
  DEMO_FULL_PROFILES,
  getDemoFullProfile,
} from '../src/data/demoFullWebsiteData';
import {
  INDUSTRY_BRAND_CONFIG,
  getIndustryBrand,
} from '../src/data/industryBrandConfig';
import {
  DEMO_ARCHITECTURE_BLUEPRINTS,
  getDemoArchitectureBlueprint,
} from '../src/components/demo/layouts/demoArchitectureBlueprints';

const EXPECTED_SPEC_SWATCHES: Record<string, [string, string, string, string, string]> = {
  'toko-baju': ['#171717', '#F7F4EF', '#D8C6B0', '#A8A29E', '#B58A5A'],
  'toko-sepatu': ['#202124', '#FFFFFF', '#FF5A1F', '#E8EAED', '#B7F34A'],
  'elektronik': ['#101828', '#2563EB', '#06B6D4', '#DCE3EA', '#FFFFFF'],
  'supermarket': ['#27864B', '#A3D977', '#FFF9E9', '#F5A623', '#174A32'],
  'skincare': ['#F4DDE2', '#C98291', '#FFF9F5', '#D8BD91', '#59443D'],
  'furniture': ['#F7F5F0', '#DCCDBA', '#80634C', '#9BA58A', '#42382F'],
  'bengkel': ['#D72638', '#252A30', '#454C54', '#FFFFFF', '#C7CDD3'],
  'detailing': ['#101C2C', '#BFC7D0', '#DFF4FA', '#27B6C8', '#FFFFFF'],
  'rental-mobil': ['#14213D', '#2563EB', '#D8DEE8', '#FFFFFF', '#D6AA55'],
  'airport-transfer': ['#111827', '#C6A76B', '#F8F5EF', '#64748B', '#FFFFFF'],
  'hotel-resort': ['#E8D8B8', '#FAF7F0', '#A6AA91', '#9B8B7A', '#454C3B'],
  'villa-homestay': ['#426B56', '#E8D8BC', '#FAF7F0', '#B97858', '#263F35'],
  'restoran': ['#C83E32', '#FFF2DC', '#687348', '#D98236', '#38251D'],
  'kafe': ['#38251D', '#76533C', '#C9A982', '#F5EBDD', '#87917A'],
  'travel-agency': ['#10243A', '#C6A66B', '#F8F5EF', '#547D91', '#242B32'],
  'adventure-tour': ['#244D3A', '#8A5A3B', '#E7D8B8', '#D97735', '#F8F6EF'],
  'properti': ['#172B4D', '#3B82F6', '#FFFFFF', '#E7ECF2', '#C4A46A'],
  'developer-properti': ['#252525', '#F7F5F0', '#A77C50', '#B7B1A8', '#473B31'],
  'klinik-medis': ['#247BA0', '#DCEFF7', '#FFFFFF', '#CDE9DF', '#17324D'],
  'klinik-gigi': ['#43BFC1', '#DDF4F0', '#FFFFFF', '#EFF3F5', '#235B60'],
  'kursus-online': ['#3157C8', '#7656D6', '#F0EDFF', '#FFFFFF', '#1D2440'],
  'kursus-bahasa': ['#1E4E8C', '#79BCE8', '#F2C94C', '#FFFFFF', '#F3F6F9'],
  'wedding-organizer': ['#D6A6A6', '#E6D2AE', '#FFF9F3', '#A77B83', '#4D3D3A'],
  'event-venue': ['#17243A', '#58728A', '#D8E0E8', '#FFFFFF', '#B8794C'],
};

async function runTests() {
  console.log('Running Smart Tech 24 Unique Industry-Specific Website Experiences Test Suite...');

  assert.equal(Object.keys(DEMO_FULL_PROFILES).length, 24, 'Must define all 24 full profiles');
  assert.equal(Object.keys(INDUSTRY_BRAND_CONFIG).length, 24, 'Must define all 24 brand configs');
  assert.equal(
    Object.keys(DEMO_ARCHITECTURE_BLUEPRINTS).length,
    24,
    'Must define all 24 unique architecture blueprints'
  );

  const uniqueHeaderVariants = new Set<string>();
  const uniqueHeroVariants = new Set<string>();
  const uniqueSectionOrders = new Set<string>();
  const uniqueReviewVariants = new Set<string>();
  const uniqueFooterVariants = new Set<string>();
  const uniqueCheckoutStepSets = new Set<string>();
  const usedHeadingFonts = new Set<string>();
  const usedBodyFonts = new Set<string>();
  const seenEmails = new Set<string>();
  const seenAddresses = new Set<string>();
  const seenBusinessNames = new Set<string>();

  const brandMarkCode = fs.readFileSync(
    path.resolve('src/components/demo/shared/DemoBrandMark.tsx'),
    'utf-8'
  );
  const heroCode = fs.readFileSync(
    path.resolve('src/components/demo/heroes/IndustryHeroes.tsx'),
    'utf-8'
  );

  for (const demo of DEMO_LIST) {
    const profile = getDemoFullProfile(demo.slug);
    const brand = getIndustryBrand(demo.slug);
    const blueprint = getDemoArchitectureBlueprint(demo.slug);

    assert.equal(profile.slug, demo.slug);
    assert.equal(brand.slug, demo.slug);
    assert.equal(blueprint.slug, demo.slug);
    assert.equal(demo.accentColor, brand.palette.primary);

    // Exact 5-color industry palette
    assert.deepEqual(
      brand.palette.specSwatches,
      EXPECTED_SPEC_SWATCHES[demo.slug],
      `${demo.slug}: specSwatches mismatch`
    );

    // Bespoke SVG emblem & bespoke Hero case implemented
    assert.ok(
      brandMarkCode.includes(`case '${demo.slug}':`),
      `DemoBrandMark missing SVG emblem for ${demo.slug}`
    );
    assert.ok(
      heroCode.includes(`case '${blueprint.heroVariant}':`),
      `IndustryHeroes missing hero case ${blueprint.heroVariant}`
    );

    // Unique blueprint dimensions
    uniqueHeaderVariants.add(blueprint.headerVariant);
    uniqueHeroVariants.add(blueprint.heroVariant);
    uniqueSectionOrders.add(blueprint.sectionOrder.join('>'));
    uniqueReviewVariants.add(blueprint.reviewVariant);
    uniqueFooterVariants.add(blueprint.footerVariant);
    uniqueCheckoutStepSets.add(blueprint.checkoutSteps.join('|'));
    usedHeadingFonts.add(brand.typography.headingFont);
    usedBodyFonts.add(brand.typography.bodyFont);

    assert.ok(!seenBusinessNames.has(demo.businessName), `Duplicate businessName: ${demo.businessName}`);
    seenBusinessNames.add(demo.businessName);
    assert.ok(!seenEmails.has(profile.contact.email), `Duplicate contact email in ${demo.slug}`);
    seenEmails.add(profile.contact.email);
    assert.ok(!seenAddresses.has(profile.contact.address), `Duplicate address in ${demo.slug}`);
    seenAddresses.add(profile.contact.address);

    // Every blueprint includes interactive workspace + reviews + contact + faq
    assert.ok(blueprint.sectionOrder.includes('workspace'), `${demo.slug}: missing workspace in sectionOrder`);
    assert.ok(blueprint.sectionOrder.includes('reviews'), `${demo.slug}: missing reviews in sectionOrder`);
    assert.ok(blueprint.sectionOrder.includes('contact'), `${demo.slug}: missing contact in sectionOrder`);
    assert.ok(blueprint.sectionOrder.includes('faq'), `${demo.slug}: missing faq in sectionOrder`);
    assert.equal(blueprint.checkoutSteps.length, 4, `${demo.slug}: must define 4 industry checkout steps`);
    assert.ok(blueprint.navMenu.length === 5, `${demo.slug}: must define 5 focused top nav links`);

    // Simulated customer reviews mandatory with clear disclaimer
    assert.ok(profile.reviews.length >= 4, `${demo.slug}: needs >= 4 simulated reviews`);
    assert.ok(
      profile.reviewsSummary.disclaimerLabel.toLowerCase().includes('simulasi'),
      `${demo.slug}: reviews must clearly state simulasi`
    );
    assert.ok(
      profile.footer.copyright.includes(demo.businessName) &&
        profile.footer.copyright.includes('Smart Tech Digital Indonesia'),
      `${demo.slug}: footer copyright attribution missing`
    );
  }

  // Strictly enforce non-universal architecture across all 24 demos!
  assert.equal(uniqueHeaderVariants.size, 24, `Expected 24 unique header variants, got ${uniqueHeaderVariants.size}`);
  assert.equal(uniqueHeroVariants.size, 24, `Expected 24 unique hero variants, got ${uniqueHeroVariants.size}`);
  assert.ok(
    uniqueSectionOrders.size >= 14,
    `Expected >= 14 distinct Information Architecture section sequences across 24 demos, got ${uniqueSectionOrders.size}`
  );
  assert.ok(
    uniqueReviewVariants.size >= 10,
    `Expected >= 10 distinct review presentation variants, got ${uniqueReviewVariants.size}`
  );
  assert.ok(
    uniqueFooterVariants.size >= 8,
    `Expected >= 8 distinct footer architectures, got ${uniqueFooterVariants.size}`
  );
  assert.equal(
    uniqueCheckoutStepSets.size,
    24,
    `Expected 24 industry-native checkout step sets, got ${uniqueCheckoutStepSets.size}`
  );
  assert.deepEqual(
    Array.from(usedHeadingFonts),
    ['var(--font-heading)'],
    'All 24 demos must use standardized Manrope heading font token var(--font-heading)'
  );
  assert.deepEqual(
    Array.from(usedBodyFonts),
    ['var(--font-body)'],
    'All 24 demos must use standardized Inter body font token var(--font-body)'
  );
  const indexCss = fs.readFileSync(path.resolve('src/index.css'), 'utf-8');
  assert.ok(
    indexCss.includes("--font-heading: 'Manrope'") && indexCss.includes("--font-body: 'Inter'"),
    'src/index.css must map --font-heading to Manrope and --font-body to Inter'
  );

  console.log(
    `✓ Test 1 & 2 Passed: 24 unique headers, 24 unique heroes, ${uniqueSectionOrders.size} distinct IA section sequences, ${uniqueReviewVariants.size} review designs, ${uniqueFooterVariants.size} footer architectures, and 24 industry checkout flows verified.`
  );

  // 3. Verify DemoWebsiteView & Checkout wiring + zero policy violations
  const viewCode = fs.readFileSync(
    path.resolve('src/components/demo/DemoWebsiteView.tsx'),
    'utf-8'
  );
  assert.ok(
    viewCode.includes('DemoExperienceComposer'),
    'DemoWebsiteView must compose demos via DemoExperienceComposer'
  );
  assert.ok(
    viewCode.includes('buildScopedBrandCssVars') && viewCode.includes('data-demo-brand'),
    'DemoWebsiteView must scope brand CSS variables per demo'
  );
  assert.ok(!viewCode.includes('fixed inset-0'), 'DemoWebsiteView must not use fixed inset-0');

  const checkoutLayoutCode = fs.readFileSync(
    path.resolve('src/components/demo/shared/checkout/CheckoutLayout.tsx'),
    'utf-8'
  );
  assert.ok(
    checkoutLayoutCode.includes('getDemoArchitectureBlueprint'),
    'CheckoutLayout must pull industry-specific step labels from demoArchitectureBlueprints'
  );

  const filesToScan = [
    'src/components/demo/layouts/demoArchitectureBlueprints.ts',
    'src/components/demo/layouts/DemoExperienceComposer.tsx',
    'src/components/demo/layouts/IndustrySectionRenderers.tsx',
    'src/components/demo/headers/IndustryHeaders.tsx',
    'src/components/demo/heroes/IndustryHeroes.tsx',
    'src/components/demo/reviews/IndustryReviews.tsx',
    'src/components/demo/footers/IndustryFooters.tsx',
    'src/components/demo/shared/DemoBrandMark.tsx',
    'src/components/demo/shared/checkout/CheckoutLayout.tsx',
    'src/components/demo/shared/checkout/PaymentResult.tsx',
    'src/components/demo/shared/checkout/InvoiceView.tsx',
    'src/components/demo/shared/checkout/TransactionHistory.tsx',
    'src/data/industryBrandConfig.ts',
  ];
  const forbidden = [
    'wa.me',
    '6281298765432',
    '812-9876-5432',
    'window.alert',
    'window.open',
    'fixed inset-0',
    '/api/artopay',
    'border-l-4',
    'animate-pulse',
  ];
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.resolve(rel), 'utf-8');
    for (const bad of forbidden) {
      assert.ok(!content.includes(bad), `Forbidden pattern "${bad}" found in ${rel}`);
    }
  }

  console.log('✓ Test 3 Passed: Composer wiring, industry checkout steps, CSS isolation, and zero policy violations verified.');
  console.log('\n🎉 ALL 24 UNIQUE INDUSTRY-SPECIFIC WEBSITE EXPERIENCE TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ 24 Unique Website Experiences Test Failed:', err);
  process.exit(1);
});
