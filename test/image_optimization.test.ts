import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {
  DEFAULT_LOGO_VERSION,
  LOCAL_OPTIMIZED_IMAGE_MANIFEST,
  resolveResponsiveImage,
} from '../src/lib/imageOptimization';

process.env.NODE_ENV = 'test';

const ROOT_DIR = process.cwd();

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

async function runTests() {
  // 1. Phase 1A: No Date.now() cache-busting on initial logoVersion in App.tsx
  const appTsx = readText('src/App.tsx');
  assert.ok(
    !appTsx.includes('useState<number>(Date.now())'),
    'App.tsx must not initialize logoVersion with Date.now()'
  );
  assert.ok(
    appTsx.includes('getInitialLogoVersion()'),
    'App.tsx must initialize logoVersion with stable getInitialLogoVersion()'
  );
  assert.equal(DEFAULT_LOGO_VERSION, 1, 'DEFAULT_LOGO_VERSION should remain stable integer 1');

  // 2. Phase 1D: Standardize /images/smart-tech-logo.png across all UI components
  const uiFilesWithLogo = [
    'src/components/public/Header.tsx',
    'src/components/public/Footer.tsx',
    'src/components/public/PrivacyPolicyView.tsx',
    'src/components/public/DemoAccessGate.tsx',
    'src/components/admin/AdminLogin.tsx',
    'src/components/admin/AdminLayout.tsx',
    'src/components/admin/SettingsView.tsx',
    'src/components/portal/PortalLogin.tsx',
    'src/components/portal/PortalDashboard.tsx',
  ];
  for (const rel of uiFilesWithLogo) {
    const content = readText(rel);
    assert.ok(
      !content.includes('/public/images/smart-tech-logo.png'),
      `${rel} must not use legacy /public/images/smart-tech-logo.png prefix`
    );
    assert.ok(
      content.includes('/images/smart-tech-logo.png'),
      `${rel} must reference standardized /images/smart-tech-logo.png`
    );
  }

  // 3. Phase 1C: Lazy loading & LCP priority checks
  const headerTsx = readText('src/components/public/Header.tsx');
  assert.ok(
    headerTsx.includes('loading="eager"') && headerTsx.includes('fetchPriority="high"'),
    'Header brand logo must load eagerly with fetchPriority="high"'
  );
  const elaneImageTsx = readText('src/components/elane-boutique/ElaneImage.tsx');
  assert.ok(
    elaneImageTsx.includes("loading={priority ? 'eager' : 'lazy'}") &&
      elaneImageTsx.includes('type="image/webp"'),
    'ElaneImage must default to lazy loading and emit WebP <source> inside <picture>'
  );
  const elaneHomeTsx = readText('src/components/elane-boutique/ElaneHomePage.tsx');
  assert.ok(
    elaneHomeTsx.includes('loading="eager"') &&
      elaneHomeTsx.includes('fetchPriority="high"') &&
      elaneHomeTsx.includes('type="image/webp"'),
    'ElaneHomePage hero must use WebP <picture> with eager high-priority LCP loading'
  );
  const demoPrimitivesTsx = readText('src/components/demo/shared/DemoPrimitives.tsx');
  assert.ok(
    demoPrimitivesTsx.includes("loading={priority ? 'eager' : 'lazy'}") &&
      demoPrimitivesTsx.includes('type="image/webp"'),
    'DemoImage must support responsive WebP <picture>, lazy default, and LCP priority'
  );

  // 4. Phase 1B: vercel.json Cache-Control headers & rewrite preservation
  const vercelConfig = JSON.parse(readText('vercel.json'));
  const headersList: Array<{ source: string; headers: Array<{ key: string; value: string }> }> =
    vercelConfig.headers || [];
  const findCacheHeader = (source: string) =>
    headersList
      .find((h) => h.source === source)
      ?.headers.find((x) => x.key.toLowerCase() === 'cache-control')?.value;

  assert.equal(findCacheHeader('/assets/(.*)'), 'public, max-age=31536000, immutable');
  assert.equal(findCacheHeader('/images/demo/(.*)'), 'public, max-age=31536000, immutable');
  assert.equal(
    findCacheHeader('/images/opt/(.*)'),
    'public, max-age=86400, stale-while-revalidate=604800'
  );
  assert.equal(
    findCacheHeader('/images/(smart-tech-logo.*|favicon.*)'),
    'public, max-age=3600, stale-while-revalidate=86400'
  );
  assert.equal(
    findCacheHeader('/(favicon.*|apple-touch-icon.*|icon-.*|site\\.webmanifest|smart-tech-logo.*|screen\\.png)'),
    'public, max-age=3600, stale-while-revalidate=86400'
  );
  assert.ok(
    (vercelConfig.rewrites || []).some((r: any) => r.source === '/api/(.*)'),
    'vercel.json must preserve /api/(.*) rewrite'
  );
  assert.equal(findCacheHeader('/sitemap.xml'), 'public, max-age=3600');
  assert.equal(findCacheHeader('/robots.txt'), 'public, max-age=3600');
  assert.ok(
    (vercelConfig.rewrites || []).some(
      (r: any) => r.destination === '/index.html' && String(r.source).includes('sitemap') && String(r.source).includes('robots')
    ),
    'vercel.json SPA fallback must exclude sitemap.xml and robots.txt'
  );

  // 5. Phase 2A-E: Manifest, WebP files, original fallbacks, public root assets, and duplicate removal
  assert.ok(!fs.existsSync(path.join(ROOT_DIR, 'src/assets/images')), 'src/assets/images duplicate must not exist');
  for (const rootAsset of [
    'public/screen.png',
    'public/images/opt/screen.webp',
    'public/favicon.ico',
    'public/favicon.png',
    'public/favicon-16x16.png',
    'public/favicon-32x32.png',
    'public/favicon-48x48.png',
    'public/favicon.svg',
    'public/apple-touch-icon.png',
    'public/android-chrome-192x192.png',
    'public/android-chrome-512x512.png',
    'public/icon-192.png',
    'public/icon-512.png',
    'public/site.webmanifest',
    'public/smart-tech-logo.png',
    'public/images/smart-tech-logo.png',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT_DIR, rootAsset)), `Required public asset missing: ${rootAsset}`);
  }

  const svgFavicon = readText('public/favicon.svg');
  assert.ok(
    svgFavicon.includes('#172554') &&
      svgFavicon.includes('#FFFFFF') &&
      !svgFavicon.includes('radialGradient') &&
      !svgFavicon.includes('linearGradient') &&
      (svgFavicon.match(/<path\b/g) || []).length === 3,
    'public/favicon.svg must use solid #172554 Deep Navy official 3-bar symbol on #FFFFFF without gradients'
  );
  const indexHtml = readText('index.html');
  for (const iconRef of [
    'href="/favicon.ico?v=2026"',
    'href="/favicon.svg?v=2026"',
    'href="/favicon-48x48.png?v=2026"',
    'href="/favicon-32x32.png?v=2026"',
    'href="/favicon-16x16.png?v=2026"',
    'href="/android-chrome-192x192.png?v=2026"',
    'href="/apple-touch-icon.png?v=2026"',
    'href="/site.webmanifest?v=2026"',
    'content="#172554"',
  ]) {
    assert.ok(indexHtml.includes(iconRef), `index.html missing official SmartTech favicon tag: ${iconRef}`);
  }

  const manifestEntries = Object.entries(LOCAL_OPTIMIZED_IMAGE_MANIFEST);
  assert.equal(manifestEntries.length, 16, 'Manifest must cover 15 demo JPGs + /screen.png');
  for (const [origUrl, meta] of manifestEntries) {
    const resolved = resolveResponsiveImage(origUrl);
    assert.ok(resolved && resolved.webpSrcSet, `resolveResponsiveImage failed for ${origUrl}`);
    const origDisk = path.join(ROOT_DIR, 'public', origUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(origDisk), `Original fallback file missing on disk: ${origDisk}`);
    const variants = meta.webpSrcSet.split(',').map((s) => s.trim().split(' ')[0]);
    for (const vUrl of variants) {
      const vDisk = path.join(ROOT_DIR, 'public', vUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(vDisk), `WebP variant missing on disk: ${vDisk}`);
    }
  }

  const unsplashResolved = resolveResponsiveImage(
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80'
  );
  assert.ok(
    unsplashResolved?.imgSrcSet?.includes('480w') &&
      unsplashResolved?.imgSrcSet?.includes('800w') &&
      unsplashResolved?.imgSrcSet?.includes('1200w'),
    'Unsplash responsive srcSet must include 480w, 800w, and 1200w'
  );

  // 6. Live Express server checks (Cache-Control, WebP Content-Type, Serverless logo upload 501)
  const adminStoreFile = path.join(
    process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.join(ROOT_DIR, 'data'),
    'admin_store.json'
  );
  const adminStoreSnapshot = fs.existsSync(adminStoreFile)
    ? fs.readFileSync(adminStoreFile)
    : null;
  process.env.ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'test-image-opt-secret-key-2026';
  const { app } = await import('../server.ts');
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 6a. Brand logo & Midnight Blue Technology favicon headers
    const logoRes = await fetch(`${baseUrl}/images/smart-tech-logo.png?v=1`);
    assert.equal(logoRes.status, 200);
    assert.ok((logoRes.headers.get('content-type') || '').includes('image/png'));
    assert.equal(
      logoRes.headers.get('cache-control'),
      'public, max-age=3600, stale-while-revalidate=86400'
    );

    for (const [iconPath, expectedMime] of [
      ['/favicon.ico', 'image/'],
      ['/favicon.ico?v=2026', 'image/'],
      ['/favicon.svg?v=2026', 'image/svg+xml'],
      ['/favicon-16x16.png?v=2026', 'image/png'],
      ['/favicon-32x32.png?v=2026', 'image/png'],
      ['/favicon-48x48.png?v=2026', 'image/png'],
      ['/apple-touch-icon.png?v=2026', 'image/png'],
      ['/android-chrome-192x192.png?v=2026', 'image/png'],
      ['/android-chrome-512x512.png?v=2026', 'image/png'],
      ['/site.webmanifest?v=2026', 'application/manifest+json'],
    ] as const) {
      const iconRes = await fetch(`${baseUrl}${iconPath}`);
      assert.equal(iconRes.status, 200, `${iconPath} must return HTTP 200`);
      assert.ok(
        (iconRes.headers.get('content-type') || '').includes(expectedMime),
        `${iconPath} must return ${expectedMime}`
      );
    }

    // 6b. Immutable demo WebP + JPG headers
    const webpRes = await fetch(
      `${baseUrl}/images/demo/boutique/opt/elane_hero_editorial_1797127873114-800w.webp`
    );
    assert.equal(webpRes.status, 200);
    assert.ok((webpRes.headers.get('content-type') || '').includes('image/webp'));
    assert.equal(webpRes.headers.get('cache-control'), 'public, max-age=31536000, immutable');

    const jpgRes = await fetch(
      `${baseUrl}/images/demo/boutique/elane_hero_editorial_1797127873114.jpg`
    );
    assert.equal(jpgRes.status, 200);
    assert.ok((jpgRes.headers.get('content-type') || '').includes('image/jpeg'));
    assert.equal(jpgRes.headers.get('cache-control'), 'public, max-age=31536000, immutable');

    // 6c. Portfolio WebP + PNG fallback
    const screenWebpRes = await fetch(`${baseUrl}/images/opt/screen.webp`);
    assert.equal(screenWebpRes.status, 200);
    assert.ok((screenWebpRes.headers.get('content-type') || '').includes('image/webp'));

    const screenPngRes = await fetch(`${baseUrl}/screen.png`);
    assert.equal(screenPngRes.status, 200);
    assert.ok((screenPngRes.headers.get('content-type') || '').includes('image/png'));

    // 6d. Unauthenticated upload-logo must fail 401
    const unauthUpload = await fetch(`${baseUrl}/api/upload-logo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageData: 'data:image/png;base64,iVBORw0KGgo=' }),
    });
    assert.equal(unauthUpload.status, 401);

    // 6e. Authenticated serverless mode check: returns HTTP 503 SUPABASE_STORAGE_NOT_CONFIGURED honestly when Supabase Storage env vars are unset
    const { issueAdminToken } = await import('../src/server/adminAuth.ts');
    const token = issueAdminToken({ email: 'admin@smarttech.id', name: 'Test Admin' });

    const prevVercel = process.env.VERCEL;
    const prevSupabase = {
      SUPABASE_URL: process.env.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET,
    };
    process.env.VERCEL = '1';
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_STORAGE_BUCKET;
    try {
      const statusRes = await fetch(`${baseUrl}/api/upload-logo/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(statusRes.status, 200);
      const statusJson: any = await statusRes.json();
      assert.equal(statusJson.success, true);
      assert.equal(statusJson.data.writable, false);
      assert.equal(statusJson.data.supabaseConfigured, false);
      assert.equal(statusJson.data.storageMode, 'serverless-unconfigured');
      assert.ok(
        Array.isArray(statusJson.data.missingEnvVars) &&
          statusJson.data.missingEnvVars.includes('SUPABASE_URL') &&
          statusJson.data.missingEnvVars.includes('SUPABASE_SERVICE_ROLE_KEY')
      );

      const validTinyPng =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
      const serverlessUpload = await fetch(`${baseUrl}/api/upload-logo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ imageData: validTinyPng }),
      });
      assert.equal(serverlessUpload.status, 503);
      const serverlessJson: any = await serverlessUpload.json();
      assert.equal(serverlessJson.success, false);
      assert.equal(serverlessJson.code, 'SUPABASE_STORAGE_NOT_CONFIGURED');
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      for (const [k, v] of Object.entries(prevSupabase)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }

    // 6f. Invalid MIME rejected in local mode
    const invalidMime = await fetch(`${baseUrl}/api/upload-logo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ imageData: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }),
    });
    assert.equal(invalidMime.status, 400);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (adminStoreSnapshot !== null) {
      fs.writeFileSync(adminStoreFile, adminStoreSnapshot);
    } else if (fs.existsSync(adminStoreFile)) {
      fs.unlinkSync(adminStoreFile);
    }
  }

  console.log('ALL IMAGE OPTIMIZATION PHASE 1 + PHASE 2 TESTS PASSED');
}

runTests().catch((err) => {
  console.error('Image optimization test failed:', err);
  process.exit(1);
});
