import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEMO_CATEGORIES,
  DEMO_LIST,
  DEMO_WEBSITES,
  getDemosByCategory,
} from '../src/data/demoWebsites';

function collectFilesRecursive(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

async function runTests() {
  console.log('Running Smart Tech 24-Demo Showcase Upgrade Test Suite...');

  // 1. Validate exact count: 24 demos across 10 categories
  assert.equal(DEMO_CATEGORIES.length, 10, 'Must have exactly 10 industry categories');
  assert.equal(DEMO_LIST.length, 24, 'Must have exactly 24 business demos');
  assert.equal(Object.keys(DEMO_WEBSITES).length, 24, 'DEMO_WEBSITES record must contain 24 demos');

  // Verify expected counts per category (Retail=6, other 9 categories=2 each)
  const expectedCounts: Record<string, number> = {
    'retail-ecommerce': 6,
    'automotive-workshop': 2,
    'transportation-rental': 2,
    'hotel-hospitality': 2,
    'food-beverage': 2,
    'travel-tourism': 2,
    'property-real-estate': 2,
    'health-wellness': 2,
    'education-learning': 2,
    'event-venue': 2,
  };
  for (const cat of DEMO_CATEGORIES) {
    const demos = getDemosByCategory(cat.id);
    assert.equal(
      demos.length,
      expectedCounts[cat.id],
      `Category ${cat.id} should have ${expectedCounts[cat.id]} demos, got ${demos.length}`
    );
  }
  console.log('✓ Test 1 Passed: 24 demos properly organized across all 10 industry categories.');

  // 2. Validate unique numbering, brand names, slugs, images, features & Lead Capture metadata
  const seenNumbers = new Set<number>();
  const seenBrands = new Set<string>();
  for (const d of DEMO_LIST) {
    assert.ok(d.demoNumber >= 1 && d.demoNumber <= 24, `Invalid demoNumber for ${d.slug}`);
    assert.ok(!seenNumbers.has(d.demoNumber), `Duplicate demoNumber ${d.demoNumber}`);
    seenNumbers.add(d.demoNumber);

    assert.ok(!seenBrands.has(d.businessName), `Duplicate brand ${d.businessName}`);
    seenBrands.add(d.businessName);

    assert.ok(d.heroImage.startsWith('http'), `${d.slug} must have valid heroImage`);
    assert.ok(d.items.length >= 4, `${d.slug} must have at least 4 catalog items`);
    assert.ok(d.features.length >= 4, `${d.slug} must declare at least 4 industry features`);
    assert.ok(d.leadFormIndustry.length > 0, `${d.slug} must declare leadFormIndustry`);
    assert.ok(d.leadFormService.length > 0, `${d.slug} must declare leadFormService`);
  }
  console.log('✓ Test 2 Passed: All 24 demos have unique numbers, brands, features, images, and lead mapping.');

  // 3. Validate lazy-loaded architecture & 24 distinct demo component mappings
  const viewPath = path.resolve('src/components/demo/DemoWebsiteView.tsx');
  const viewCode = fs.readFileSync(viewPath, 'utf-8');
  assert.ok(viewCode.includes('lazy(') && viewCode.includes('<Suspense'), 'DemoWebsiteView must lazy-load demos');
  for (const d of DEMO_LIST) {
    assert.ok(
      viewCode.includes(`'${d.slug}':`),
      `DemoWebsiteView must register dedicated component mapping for slug '${d.slug}'`
    );
  }
  console.log('✓ Test 3 Passed: DemoWebsiteView lazy-loads dedicated components for all 24 demo slugs.');

  // 4. Security & Privacy Scan across ALL demo files (recursive!)
  const demoFiles = collectFilesRecursive(path.resolve('src/components/demo'));
  assert.ok(demoFiles.length >= 12, `Expected at least 12 modular demo files, found ${demoFiles.length}`);

  const forbiddenPatterns = [
    'wa.me',
    '6281298765432',
    '812-9876-5432',
    '/api/artopay/checkout',
    'paymentGateway.createPaymentOrder',
    'window.alert',
    'window.open',
  ];

  for (const file of demoFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    for (const bad of forbiddenPatterns) {
      assert.ok(
        !content.includes(bad),
        `Forbidden pattern "${bad}" found in ${path.relative(process.cwd(), file)}`
      );
    }
  }
  console.log(`✓ Test 4 Passed: All ${demoFiles.length} demo files are free of public WhatsApp, real payment gateways, and alert/popups.`);

  // 5. Validate Demo Showcase Catalog & Lead Capture Prefill Wiring
  const showcaseCode = fs.readFileSync(path.resolve('src/components/public/DemoShowcaseSection.tsx'), 'utf-8');
  assert.ok(showcaseCode.includes('DEMO_CATEGORIES'), 'DemoShowcaseSection must use DEMO_CATEGORIES');
  assert.ok(showcaseCode.includes('onConsultSimilar'), 'DemoShowcaseSection must support direct consultation CTA per demo');
  assert.ok(showcaseCode.includes('Lihat Demo'), 'DemoShowcaseSection must show Lihat Demo CTA');

  const appCode = fs.readFileSync(path.resolve('src/App.tsx'), 'utf-8');
  assert.ok(appCode.includes('prefillIndustry'), 'App.tsx must wire prefillIndustry from Demo Showcase');
  assert.ok(appCode.includes('prefillServiceInterest'), 'App.tsx must wire prefillServiceInterest from Demo Showcase');

  const inquiryCode = fs.readFileSync(path.resolve('src/components/public/InquirySection.tsx'), 'utf-8');
  assert.ok(inquiryCode.includes('prefillIndustry'), 'InquirySection must accept prefillIndustry');
  assert.ok(inquiryCode.includes('prefillServiceInterest'), 'InquirySection must accept prefillServiceInterest');
  console.log('✓ Test 5 Passed: Demo Showcase catalog and Lead Capture auto-prefill wiring verified.');

  console.log('\n🎉 ALL 24-DEMO SHOWCASE UPGRADE TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ 24-Demo Showcase Test Failed:', err);
  process.exit(1);
});
