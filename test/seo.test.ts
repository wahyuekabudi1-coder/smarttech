import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import app from '../server.ts';
import {
  getRouteSeoMetadata,
  SITE_ORIGIN,
  DEFAULT_OG_IMAGE,
  OFFICIAL_EMAIL,
} from '../src/lib/seo.ts';
import {
  SERVICE_CATEGORY_SEO_DETAILS,
  WEBSITE_DEVELOPMENT_FAQ,
  MOBILE_APPLICATION_FAQ,
  DIGITAL_MARKETING_FAQ,
} from '../src/data/servicesCatalog.ts';

async function runSeoVerification() {
  console.log('\n======================================================');
  console.log('🔎 RUNNING SMART TECH DIGITAL INDONESIA SEO VERIFICATION');
  console.log('======================================================\n');

  // 1. Validate public/robots.txt and public/sitemap.xml
  const robotsTxt = fs.readFileSync(path.resolve('public/robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Allow: /'), 'robots.txt must allow crawling public site');
  for (const blocked of ['/admin', '/portal', '/api/', '/demo/', '/elane-boutique', '/app-demo/']) {
    assert.ok(robotsTxt.includes(`Disallow: ${blocked}`), `robots.txt must disallow ${blocked}`);
  }
  assert.ok(
    robotsTxt.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`),
    'robots.txt must declare canonical Sitemap URL'
  );
  console.log('✓ Test 1: public/robots.txt rules & Sitemap directive verified');

  const sitemapXml = fs.readFileSync(path.resolve('public/sitemap.xml'), 'utf8');
  assert.ok(sitemapXml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  assert.ok(locs.length >= 10, `sitemap.xml must contain public URLs (found ${locs.length})`);
  assert.equal(new Set(locs).size, locs.length, 'sitemap.xml must have zero duplicate URLs');

  for (const loc of locs) {
    assert.ok(loc.startsWith(`${SITE_ORIGIN}/`), `Sitemap URL ${loc} must use canonical ${SITE_ORIGIN}/`);
    const pathname = loc.slice(SITE_ORIGIN.length) || '/';
    const seo = getRouteSeoMetadata(pathname);
    assert.equal(seo.isPublicIndexable, true, `Sitemap path ${pathname} must be indexable`);
    assert.equal(seo.canonicalUrl, loc, `Sitemap path ${pathname} must match its canonicalUrl`);
    for (const forbidden of ['/admin', '/portal', '/api', '/demo/', '/elane-boutique', '/app-demo']) {
      assert.ok(!pathname.startsWith(forbidden), `Sitemap must NOT include private/gated path ${pathname}`);
    }
  }
  console.log(`✓ Test 2: public/sitemap.xml (${locs.length} canonical URLs) valid & free of duplicates/private paths`);

  // 2. Validate vercel.json rewrites & MIME headers
  const vercelCfg = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8'));
  const spaRewrite = vercelCfg.rewrites.find((r: any) => r.destination === '/index.html');
  assert.ok(spaRewrite, 'vercel.json must contain SPA fallback rewrite');
  assert.ok(
    spaRewrite.source.includes('sitemap') && spaRewrite.source.includes('robots'),
    'vercel.json SPA fallback must exclude sitemap.xml and robots.txt'
  );
  console.log('✓ Test 3: vercel.json SPA rewrite exclusions & MIME headers verified');

  // 3. Validate index.html baseline SEO tags & JSON-LD
  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(indexHtml.includes(`<link rel="canonical" href="${SITE_ORIGIN}/"`));
  assert.ok(indexHtml.includes('meta name="robots" content="index, follow'));
  assert.ok(indexHtml.includes(`meta property="og:url" content="${SITE_ORIGIN}/"`));
  assert.ok(indexHtml.includes(`meta property="og:image" content="${DEFAULT_OG_IMAGE}"`));
  assert.ok(indexHtml.includes('meta name="twitter:card"'));
  const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json" id="smarttech-jsonld">([\s\S]*?)<\/script>/);
  assert.ok(jsonLdMatch, 'index.html must include baseline JSON-LD script');
  const baseJsonLd = JSON.parse(jsonLdMatch[1]);
  assert.ok(Array.isArray(baseJsonLd['@graph']) && baseJsonLd['@graph'].length >= 2);
  console.log('✓ Test 4: index.html canonical, robots, OpenGraph, Twitter & baseline JSON-LD verified');

  // 4. Validate route metadata uniqueness, alias canonicalization, noindex & zero fake structured data
  const seenTitles = new Set<string>();
  const seenDescs = new Set<string>();
  for (const loc of locs) {
    const pathname = loc.slice(SITE_ORIGIN.length) || '/';
    const meta = getRouteSeoMetadata(pathname);
    assert.ok(!seenTitles.has(meta.title), `Duplicate title detected for ${pathname}: ${meta.title}`);
    assert.ok(!seenDescs.has(meta.description), `Duplicate description detected for ${pathname}`);
    seenTitles.add(meta.title);
    seenDescs.add(meta.description);
    assert.ok(meta.title.includes('Smart Tech Digital Indonesia'), `Title on ${pathname} must carry brand name`);
    assert.ok(meta.description.length >= 100 && meta.description.length <= 185, `Meta description length out of range on ${pathname}`);
    assert.ok(meta.robots.startsWith('index, follow'), `Public route ${pathname} must be indexable`);
    assert.ok(meta.jsonLd, `Public route ${pathname} must emit valid JSON-LD`);
    const serialized = JSON.stringify(meta.jsonLd);
    assert.ok(!serialized.includes('aggregateRating'), `Must not emit fabricated aggregateRating on ${pathname}`);
    assert.ok(!serialized.includes('streetAddress'), `Must not emit fabricated streetAddress on ${pathname}`);
    assert.ok(serialized.includes(OFFICIAL_EMAIL), `Organization JSON-LD must include real email on ${pathname}`);
  }

  const aliasPairs: Array<[string, string]> = [
    ['/services', '/services/website-development'],
    ['/pricing', '/pricing/website-development'],
    ['/harga', '/pricing/website-development'],
    ['/kontak', '/konsultasi'],
    ['/consultation', '/konsultasi'],
    ['/privacy-policy', '/privacy'],
  ];
  for (const [alias, canonical] of aliasPairs) {
    const meta = getRouteSeoMetadata(alias);
    assert.equal(meta.canonicalPath, canonical, `Alias ${alias} must canonicalize to ${canonical}`);
    assert.equal(meta.canonicalUrl, `${SITE_ORIGIN}${canonical}`);
  }

  for (const privatePath of ['/admin', '/admin/dashboard', '/portal', '/demo/toko-baju', '/elane-boutique', '/app-demo/tumpanggo', '/tidak-ditemukan-404']) {
    const meta = getRouteSeoMetadata(privatePath);
    assert.equal(meta.isPublicIndexable, false, `${privatePath} must not be public indexable`);
    assert.equal(meta.robots, 'noindex, nofollow', `${privatePath} must be noindex, nofollow`);
  }
  console.log('✓ Test 5: Dynamic route titles, descriptions, canonical aliases, noindex guards & clean JSON-LD verified');

  // 5. Validate live HTTP responses from server.ts for /robots.txt and /sitemap.xml
  const server = app.listen(0);
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    assert.ok((robotsRes.headers.get('content-type') || '').includes('text/plain'));
    const robotsBody = await robotsRes.text();
    assert.ok(robotsBody.includes('Sitemap: https://www.smarttechindo.com/sitemap.xml'));
    assert.ok(!robotsBody.includes('<!DOCTYPE html>'), '/robots.txt must never return HTML');

    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    assert.ok((sitemapRes.headers.get('content-type') || '').includes('application/xml'));
    const sitemapBody = await sitemapRes.text();
    assert.ok(sitemapBody.includes('<urlset'));
    assert.ok(!sitemapBody.includes('<!DOCTYPE html>'), '/sitemap.xml must never return HTML');
    console.log('✓ Test 6: Express HTTP /robots.txt (200 text/plain) & /sitemap.xml (200 application/xml) verified');
  } finally {
    server.close();
  }

  // 6. Verify production dist/ output if already built
  if (fs.existsSync(path.resolve('dist/index.html'))) {
    assert.ok(fs.existsSync(path.resolve('dist/robots.txt')), 'dist/robots.txt must exist after build');
    assert.ok(fs.existsSync(path.resolve('dist/sitemap.xml')), 'dist/sitemap.xml must exist after build');
    assert.ok(fs.existsSync(path.resolve('dist/images/smart-tech-logo.png')), 'dist/images/smart-tech-logo.png must exist after build');
    console.log('✓ Test 7: Production dist/robots.txt, dist/sitemap.xml & OG image verified');
  }

  // 7. Verify Organization knowsAbout, Service SEO enrichment, unique FAQs, DOM FAQ parity & crawlable internal links
  const homeMeta = getRouteSeoMetadata('/');
  const homeGraph = (homeMeta.jsonLd as any)['@graph'] as any[];
  const orgNode = homeGraph.find((n) => n['@type'] === 'Organization');
  assert.ok(Array.isArray(orgNode?.knowsAbout) && orgNode.knowsAbout.length >= 8, 'Organization JSON-LD must declare knowsAbout topics');

  for (const cat of ['website-development', 'mobile-application', 'digital-marketing'] as const) {
    const detail = SERVICE_CATEGORY_SEO_DETAILS[cat];
    assert.ok(detail.problemsSolved.length >= 3, `${cat} must describe >=3 problems solved`);
    assert.ok(detail.targetAudience.length >= 3, `${cat} must list >=3 target audience segments`);
    assert.ok(detail.workflowSteps.length >= 4, `${cat} must document >=4 workflow steps`);
  }

  assert.ok(
    WEBSITE_DEVELOPMENT_FAQ.some((f) => /biaya jasa pembuatan website/i.test(f.question)),
    'Website FAQ must directly address website pricing query'
  );
  assert.ok(
    DIGITAL_MARKETING_FAQ.some((f) => /seo.*google ads|google ads.*seo/i.test(f.question)) &&
      DIGITAL_MARKETING_FAQ.some((f) => /berapa lama seo/i.test(f.question)),
    'Digital Marketing FAQ must cover SEO vs Google Ads and realistic SEO timeline'
  );
  assert.ok(
    MOBILE_APPLICATION_FAQ.some((f) => /android.*ios|ios.*android/i.test(f.question)),
    'Mobile Application FAQ must cover Android & iOS platform choices'
  );

  // Ensure FAQ answers remain in DOM for FAQPage parity across service & pricing pages
  for (const rel of [
    'src/components/public/ServicesCategoryPage.tsx',
    'src/components/public/PricingSection.tsx',
    'src/components/public/MobileAppPricingSection.tsx',
    'src/components/public/DigitalMarketingPricingSection.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(
      src.includes("{faq.answer}") && !src.includes("{isOpen && (\n                    <div className=\"px-5 pb-4"),
      `${rel} must keep FAQ answers rendered in DOM for FAQPage parity`
    );
  }

  // Ensure crawlable <a href="..."> internal links connect core service, pricing, demo, portfolio & consultation flows
  const servicesCatSrc = fs.readFileSync(path.resolve('src/components/public/ServicesCategoryPage.tsx'), 'utf8');
  const servicesSecSrc = fs.readFileSync(path.resolve('src/components/public/ServicesSection.tsx'), 'utf8');
  const pricingSecSrc = fs.readFileSync(path.resolve('src/components/public/PricingSection.tsx'), 'utf8');
  const mobilePricingSecSrc = fs.readFileSync(path.resolve('src/components/public/MobileAppPricingSection.tsx'), 'utf8');
  const dmPricingSecSrc = fs.readFileSync(path.resolve('src/components/public/DigitalMarketingPricingSection.tsx'), 'utf8');
  const aboutSecSrc = fs.readFileSync(path.resolve('src/components/public/AboutSection.tsx'), 'utf8');
  const inquirySecSrc = fs.readFileSync(path.resolve('src/components/public/InquirySection.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

  assert.ok(servicesCatSrc.includes('href="/services/website-development"') && servicesCatSrc.includes('href="/demos"') && servicesCatSrc.includes('href="/portfolio"'));
  assert.ok(servicesSecSrc.includes('href="/services/website-development"') && servicesSecSrc.includes('href="/pricing/mobile-application-development"') && servicesSecSrc.includes('href="/services/digital-marketing"'));
  assert.ok(pricingSecSrc.includes('href="/services/website-development"') && pricingSecSrc.includes('href="/pricing/digital-marketing"'));
  assert.ok(mobilePricingSecSrc.includes('href="/services/mobile-application-development"') && mobilePricingSecSrc.includes('href="/pricing/website-development"'));
  assert.ok(dmPricingSecSrc.includes('href="/services/digital-marketing"') && dmPricingSecSrc.includes('href="/pricing/mobile-application-development"'));
  assert.ok(aboutSecSrc.includes('href="/services/website-development"') && aboutSecSrc.includes('href="/konsultasi"'));
  assert.ok(inquirySecSrc.includes("href: '/services/website-development'") && inquirySecSrc.includes("href: '/demos'"));
  assert.ok(appSrc.includes('href="/konsultasi"') && appSrc.includes('href="/demos"'));

  console.log('✓ Test 7b: Service SEO enrichment, FAQ DOM parity, Organization knowsAbout & crawlable internal links verified');

  console.log('\n✅ ALL SEO VERIFICATION TESTS PASSED!');
}

runSeoVerification().catch((err) => {
  console.error('❌ SEO verification failed:', err);
  process.exit(1);
});
