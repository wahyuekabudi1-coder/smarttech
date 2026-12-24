import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

const ROOT_DIR = process.cwd();
const STORE_FILE = path.join(
  process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.join(ROOT_DIR, 'data'),
  'admin_store.json'
);
const originalStoreBackup = fs.existsSync(STORE_FILE)
  ? fs.readFileSync(STORE_FILE, 'utf8')
  : null;

const EXPECTED_BOUTIQUE_FILES = [
  'elane_party_burgundy_gown_1797127872179.jpg',
  'elane_hero_editorial_1797127873114.jpg',
  'elane_wedding_reception_dress_1797127873745.jpg',
  'elane_chinese_imperial_qipao_1797127873780.jpg',
  'elane_party_sequin_dress_1797127874177.jpg',
  'elane_wedding_bridal_gown_1797127874655.jpg',
  'elane_wedding_couple_1797128539465.jpg',
  'elane_groom_suit_1797128541685.jpg',
  'elane_family_burgundy_1797128544198.jpg',
  'elane_chinese_groom_family_1797128544700.jpg',
  'elane_family_champagne_1797128544810.jpg',
];

const EXPECTED_MOBILE_FILES = [
  'tumpanggo_app_showcase_1797130702453.jpg',
  'marketplace_app_showcase_1797130703584.jpg',
  'tumpang_food_culinary_1797130704154.jpg',
  'tumpang_niaga_umkm_1797130705960.jpg',
];

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx|json|html)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

async function runTests() {
  // 1. Verify all 11 boutique images & 4 mobile images exist in public/ with responsive WebP variants,
  //    and verify unused duplicate src/assets/images/ directory has been safely removed.
  assert.ok(
    !fs.existsSync(path.join(ROOT_DIR, 'src/assets/images')),
    'Unused duplicate src/assets/images directory must be removed'
  );

  for (const file of EXPECTED_BOUTIQUE_FILES) {
    const pubFile = path.join(ROOT_DIR, 'public/images/demo/boutique', file);
    assert.ok(fs.existsSync(pubFile), `Public boutique file missing: ${pubFile}`);
    assert.ok(fs.statSync(pubFile).size > 10000, `Public boutique file appears empty: ${file}`);
    const base = file.replace(/\.jpg$/i, '');
    for (const width of [480, 800, 1200]) {
      const webpFile = path.join(ROOT_DIR, 'public/images/demo/boutique/opt', `${base}-${width}w.webp`);
      assert.ok(fs.existsSync(webpFile), `Optimized boutique WebP missing: ${webpFile}`);
      assert.ok(
        fs.statSync(webpFile).size < fs.statSync(pubFile).size,
        `Optimized WebP ${base}-${width}w.webp should be smaller than original JPG`
      );
    }
  }

  for (const file of EXPECTED_MOBILE_FILES) {
    const pubFile = path.join(ROOT_DIR, 'public/images/demo/mobile', file);
    assert.ok(fs.existsSync(pubFile), `Public mobile file missing: ${pubFile}`);
    assert.ok(fs.statSync(pubFile).size > 10000, `Public mobile file appears empty: ${file}`);
    const base = file.replace(/\.jpg$/i, '');
    for (const width of [480, 800, 1200]) {
      const webpFile = path.join(ROOT_DIR, 'public/images/demo/mobile/opt', `${base}-${width}w.webp`);
      assert.ok(fs.existsSync(webpFile), `Optimized mobile WebP missing: ${webpFile}`);
      assert.ok(
        fs.statSync(webpFile).size < fs.statSync(pubFile).size,
        `Optimized WebP ${base}-${width}w.webp should be smaller than original JPG`
      );
    }
  }

  // 2. Verify zero /src/assets/images/ references remain in src/ (excluding backend migration normalizer itself) or data/admin_store.json
  for (const file of walkFiles(path.join(ROOT_DIR, 'src'))) {
    const rel = path.relative(ROOT_DIR, file);
    if (rel === 'src/server/adminStore.ts') {
      // adminStore.ts retains only the string check inside normalizeDemoAssetUrl to auto-migrate legacy DB entries
      const content = fs.readFileSync(file, 'utf8');
      const matches = content.match(/\/src\/assets\/images\//g) || [];
      assert.equal(
        matches.length,
        2,
        'adminStore.ts may reference /src/assets/images/ ONLY inside normalizeDemoAssetUrl migration logic'
      );
      continue;
    }
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(
      !content.includes('/src/assets/images/'),
      `Forbidden /src/assets/images/ reference still present in ${rel}`
    );
  }

  const storeJsonRaw = fs.readFileSync(path.join(ROOT_DIR, 'data', 'admin_store.json'), 'utf8');
  assert.ok(
    !storeJsonRaw.includes('/src/assets/images/'),
    'data/admin_store.json must not contain /src/assets/images/ references'
  );

  // 3. Verify all data exports use /images/demo/... and resolve to real public files
  const {
    ELANE_IMAGES,
    ELANE_CATEGORIES,
    ELANE_PRODUCTS,
  } = await import('../src/data/elaneBoutique.ts');
  const {
    MOBILE_APP_IMAGES,
    MOBILE_APP_SHOWCASE_ITEMS,
    TUMPANG_FOOD_MERCHANTS,
    TUMPANG_NIAGA_PRODUCTS,
    INITIAL_MARKETPLACE_PRODUCTS,
  } = await import('../src/data/mobileDemos.ts');

  const allReferencedPublicUrls = new Set<string>([
    ...Object.values(ELANE_IMAGES),
    ...Object.values(ELANE_CATEGORIES).flatMap((c) => [c.heroImage, c.cardImage]),
    ...ELANE_PRODUCTS.flatMap((p) => [p.primaryImage, ...p.gallery.map((g) => g.image)]),
    ...Object.values(MOBILE_APP_IMAGES),
    ...MOBILE_APP_SHOWCASE_ITEMS.map((i) => i.thumbnail),
    ...TUMPANG_FOOD_MERCHANTS.map((m) => m.image),
    ...TUMPANG_NIAGA_PRODUCTS.map((p) => p.image),
    ...INITIAL_MARKETPLACE_PRODUCTS.map((p) => p.image),
  ]);

  for (const url of allReferencedPublicUrls) {
    assert.ok(
      url.startsWith('/images/demo/'),
      `Expected /images/demo/ URL, found: ${url}`
    );
    const pubPath = path.join(ROOT_DIR, 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(pubPath), `Referenced image missing on disk: ${pubPath}`);
  }

  // 4. Verify live HTTP serving (200 OK + image/jpeg) for all 15 files & adminStore registry
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    for (const [slug, expectedThumbnail] of [
      ['fashion-boutique', '/images/demo/boutique/elane_hero_editorial_1797127873114.jpg'],
      ['tumpanggo', '/images/demo/mobile/tumpanggo_app_showcase_1797130702453.jpg'],
      ['marketplace-app', '/images/demo/mobile/marketplace_app_showcase_1797130703584.jpg'],
    ] as const) {
      const resolveRes = await fetch(`${baseUrl}/api/demo-access/resolve/${slug}`);
      assert.equal(resolveRes.status, 200, `Expected 200 for /api/demo-access/resolve/${slug}`);
      const resolveJson = await resolveRes.json();
      assert.equal(resolveJson.data?.thumbnail, expectedThumbnail);
    }

    // Verify all 15 image files return 200 OK with image/jpeg
    const allPublicUrls = [
      ...EXPECTED_BOUTIQUE_FILES.map((f) => `/images/demo/boutique/${f}`),
      ...EXPECTED_MOBILE_FILES.map((f) => `/images/demo/mobile/${f}`),
    ];

    for (const imgUrl of allPublicUrls) {
      const res = await fetch(`${baseUrl}${imgUrl}`);
      assert.equal(res.status, 200, `Expected HTTP 200 for ${imgUrl}, got ${res.status}`);
      const ctype = res.headers.get('content-type') || '';
      assert.ok(
        ctype.includes('image/jpeg'),
        `Expected image/jpeg content-type for ${imgUrl}, got ${ctype}`
      );
      const buf = await res.arrayBuffer();
      assert.ok(buf.byteLength > 10000, `Unexpected tiny image payload for ${imgUrl}`);
    }

    // Verify nonexistent image does not return 200 HTML
    const missingRes = await fetch(`${baseUrl}/images/demo/nonexistent_test_file.jpg`);
    assert.notEqual(missingRes.status, 200, 'Nonexistent image path must not return 200 OK');

    // 5. Verify production build output (dist/) if built
    const distDir = path.join(ROOT_DIR, 'dist');
    if (fs.existsSync(distDir)) {
      for (const file of EXPECTED_BOUTIQUE_FILES) {
        const distFile = path.join(distDir, 'images/demo/boutique', file);
        const pubFile = path.join(ROOT_DIR, 'public/images/demo/boutique', file);
        assert.ok(fs.existsSync(distFile), `Missing built boutique image in dist/: ${distFile}`);
        assert.equal(fs.statSync(distFile).size, fs.statSync(pubFile).size);
      }
      for (const file of EXPECTED_MOBILE_FILES) {
        const distFile = path.join(distDir, 'images/demo/mobile', file);
        const pubFile = path.join(ROOT_DIR, 'public/images/demo/mobile', file);
        assert.ok(fs.existsSync(distFile), `Missing built mobile image in dist/: ${distFile}`);
        assert.equal(fs.statSync(distFile).size, fs.statSync(pubFile).size);
      }
      for (const distAsset of walkFiles(distDir)) {
        const content = fs.readFileSync(distAsset, 'utf8');
        assert.ok(
          !content.includes('/src/assets/images/'),
          `Built artifact ${path.relative(ROOT_DIR, distAsset)} must NOT contain /src/assets/images/`
        );
      }

      // Spin up production static preview server directly against dist/
      const expressMod = await import('express');
      const prodApp = expressMod.default();
      prodApp.use(expressMod.default.static(distDir));
      prodApp.use(['/images', '/assets'], (_req, prodRes) => {
        prodRes.status(404).json({ success: false, error: 'Asset statis tidak ditemukan.' });
      });
      prodApp.get('*', (_req, prodRes) => {
        prodRes.sendFile(path.join(distDir, 'index.html'));
      });
      const prodServer = prodApp.listen(0);
      const prodPort = (prodServer.address() as AddressInfo).port;
      const prodBaseUrl = `http://127.0.0.1:${prodPort}`;
      try {
        for (const imgUrl of allPublicUrls) {
          const prodImgRes = await fetch(`${prodBaseUrl}${imgUrl}`);
          assert.equal(prodImgRes.status, 200, `Production dist/ HTTP 200 failed for ${imgUrl}`);
          const ctype = prodImgRes.headers.get('content-type') || '';
          assert.ok(ctype.includes('image/jpeg'), `Production dist/ expected image/jpeg for ${imgUrl}, got ${ctype}`);
        }
        const prodMissingImg = await fetch(`${prodBaseUrl}/images/demo/nonexistent_prod_test.jpg`);
        assert.equal(prodMissingImg.status, 404, 'Missing /images/* in production must return 404, not 200 HTML');

        const spaRes = await fetch(`${prodBaseUrl}/elane-boutique`);
        assert.equal(spaRes.status, 200);
        assert.ok((spaRes.headers.get('content-type') || '').includes('text/html'));
      } finally {
        prodServer.close();
      }
    }

    // Verify normalizeDemoAssetUrl via getManagedDemos / updateManagedDemo
    const updated = adminStore.updateManagedDemo('DEMO001', {
      thumbnail: '/src/assets/images/elane_hero_editorial_1797127873114.jpg',
    });
    assert.equal(updated.success, true);
    assert.equal(
      updated.demo?.thumbnail,
      '/images/demo/boutique/elane_hero_editorial_1797127873114.jpg',
      'Legacy /src/assets/images/ thumbnail must auto-normalize to /images/demo/boutique/'
    );

    // Verify all active demoRegistry entries have no /src/assets/images/ thumbnails
    for (const d of adminStore.getManagedDemos(true)) {
      assert.ok(
        !String(d.thumbnail || '').includes('/src/assets/images/'),
        `Demo ${d.id} (${d.slug}) still contains legacy thumbnail: ${d.thumbnail}`
      );
    }

    console.log('✅ demo_images_production.test.ts: ALL 15 DEMO IMAGES, DIST BUILD & MIGRATION ASSERTIONS PASSED');
  } finally {
    server.close();
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ demo_images_production.test.ts failed:', err);
  process.exit(1);
});
