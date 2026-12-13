import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function walkFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function runTests() {
  console.log('Running Smart Tech Digital Indonesia Typography Standardization verification...');

  // 1. Official Google Fonts in index.html (ONLY Manrope + Inter, weights 400-800, display=swap, preconnect)
  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('rel="preconnect" href="https://fonts.googleapis.com"'),
    'index.html must preconnect to fonts.googleapis.com'
  );
  assert.ok(
    indexHtml.includes('rel="preconnect" href="https://fonts.gstatic.com"'),
    'index.html must preconnect to fonts.gstatic.com'
  );
  assert.ok(
    indexHtml.includes(
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Manrope:wght@400;500;600;700;800&display=swap'
    ),
    'index.html must load official Google Fonts Inter & Manrope with exact weights 400,500,600,700,800 and display=swap'
  );

  for (const legacyFont of [
    'Plus+Jakarta+Sans',
    'Playfair+Display',
    'Cormorant+Garamond',
    'DM+Sans',
    'Oswald',
    'Outfit',
    'JetBrains+Mono',
  ]) {
    assert.ok(
      !indexHtml.includes(legacyFont),
      `index.html must NOT load unused legacy font "${legacyFont}"`
    );
  }

  // 2. CSS Variables Typography System, clamp() Fluid Scale & CLS-Safe Metric Fallbacks in src/index.css
  const indexCss = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  for (const token of [
    "font-family: 'Manrope Fallback'",
    "font-family: 'Inter Fallback'",
    'size-adjust:',
    "--font-heading: 'Manrope'",
    "--font-body: 'Inter'",
    "--font-metric: 'Manrope'",
    '--text-hero: clamp(',
    '--text-display: clamp(',
    '--text-h1: clamp(',
    '--text-h2: clamp(',
    '--text-h3: clamp(',
    '--text-body: clamp(',
    '--text-metric: clamp(',
    '--text-metric-sm: clamp(',
    'overflow-wrap: break-word;',
    'text-wrap: balance;',
    'font-variant-numeric: tabular-nums;',
    '.type-hero',
    '.type-display',
    '.type-h1',
    '.type-h2',
    '.type-metric',
    '.font-metric',
  ]) {
    assert.ok(indexCss.includes(token), `src/index.css must define "${token}"`);
  }

  // 3. Zero Legacy Font Family Declarations Across ALL of src/ (Public, Demos, Boutique, Mobile Apps, Admin, Portal, CRM)
  const srcFiles = walkFiles(path.resolve('src'), ['.ts', '.tsx', '.css']);
  const legacyPatterns = [
    'Playfair Display',
    'Playfair_Display',
    'Cormorant Garamond',
    'Plus Jakarta Sans',
    'DM Sans',
    'DM_Sans',
    'JetBrains Mono',
    "'Oswald'",
  ];

  for (const filePath of srcFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(process.cwd(), filePath);
    for (const bad of legacyPatterns) {
      assert.ok(
        !content.includes(bad),
        `Legacy font reference "${bad}" found in ${rel} — all views must use Manrope + Inter`
      );
    }
  }

  // 4. Industry Brand Config (all 24 Demo Websites) uses CSS variables
  const brandCfg = fs.readFileSync(path.resolve('src/data/industryBrandConfig.ts'), 'utf8');
  const headingMatches = brandCfg.match(/headingFont:\s*"var\(--font-heading\)"/g) || [];
  const bodyMatches = brandCfg.match(/bodyFont:\s*"var\(--font-body\)"/g) || [];
  assert.ok(headingMatches.length >= 24, 'All 24 demo brand configs must use var(--font-heading)');
  assert.ok(bodyMatches.length >= 24, 'All 24 demo brand configs must use var(--font-body)');

  // 5. Key Public, Portal Admin, CRM & Portal Client Components use fluid clamp() & Manrope metric classes
  const componentChecks: Array<[string, string[]]> = [
    ['src/components/public/Hero.tsx', ['type-hero', 'font-metric']],
    ['src/components/public/AboutSection.tsx', ['type-hero']],
    ['src/components/public/ServicesSection.tsx', ['type-h2', 'font-metric']],
    ['src/components/public/PricingSection.tsx', ['type-display', 'font-metric']],
    ['src/components/public/DemoShowcaseSection.tsx', ['type-h2']],
    ['src/components/public/MobileAppPricingSection.tsx', ['type-display']],
    ['src/components/public/DigitalMarketingPricingSection.tsx', ['type-display']],
    ['src/components/public/ServicesCategoryPage.tsx', ['type-display']],
    ['src/components/admin/DashboardView.tsx', ['type-h1', 'type-metric-sm']],
    ['src/components/admin/DemoApprovalRequestsView.tsx', ['type-h2', 'type-metric-sm']],
    ['src/components/admin/DemoLeadsView.tsx', ['type-h2', 'type-metric-sm']],
    ['src/components/admin/ReportsView.tsx', ['type-h2', 'type-metric']],
    ['src/components/portal/PortalDashboard.tsx', ['type-h1', 'font-metric']],
  ];

  for (const [relPath, tokens] of componentChecks) {
    const src = fs.readFileSync(path.resolve(relPath), 'utf8');
    for (const tok of tokens) {
      assert.ok(src.includes(tok), `${relPath} must use standardized typography class "${tok}"`);
    }
  }

  console.log('✅ All Smart Tech Digital Indonesia Typography Standardization assertions passed!');
}

runTests();
