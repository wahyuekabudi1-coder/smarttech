import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import sharp from 'sharp';
import {
  DEFAULT_SUPABASE_STORAGE_BUCKET,
  sanitizeImageFilename,
  validateUploadedImageInput,
  uploadOptimizedImage,
  deleteStorageObjectKeys,
  getSupabaseStorageStatus,
  setSupabaseStorageClientFactoryForTest,
  SupabaseStorageError,
} from '../src/server/supabaseStorage.ts';

const ROOT = process.cwd();
const ADMIN_STORE_PATH = path.join(
  process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.join(ROOT, 'data'),
  'admin_store.json'
);
const UPLOADS_DIR = path.join(ROOT, 'public', 'uploads');

function isWebpMagic(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

async function createSamplePng(width = 960, height = 640): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 23, g: 37, b: 84, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

async function runTests() {
  // ---------------------------------------------------------------------------
  // 1. Static config & zero-credential leak verification
  // ---------------------------------------------------------------------------
  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf-8');
  for (const envName of [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_STORAGE_BUCKET',
  ]) {
    assert.ok(envExample.includes(`${envName}=`), `.env.example must define ${envName}`);
  }
  assert.ok(!envExample.includes('R2_SECRET_ACCESS_KEY='), '.env.example should no longer depend on R2_*');
  assert.equal(DEFAULT_SUPABASE_STORAGE_BUCKET, 'smarttech-media');

  const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf-8'));
  const spaRewrite = vercelJson.rewrites?.find((r: any) => r.destination === '/index.html');
  assert.ok(spaRewrite && String(spaRewrite.source).includes('uploads'), 'vercel.json must exclude /uploads from SPA rewrite');

  // Verify no SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_* secrets exist in frontend src/
  const frontendFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'server') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) frontendFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  for (const file of frontendFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    assert.ok(
      !content.includes('SUPABASE_SERVICE_ROLE_KEY'),
      `Frontend file must never reference SUPABASE_SERVICE_ROLE_KEY: ${file}`
    );
    assert.ok(
      !content.includes('VITE_SUPABASE_'),
      `Frontend file must never expose VITE_SUPABASE_*: ${file}`
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Filename sanitization, MIME, magic bytes, and size limit guards
  // ---------------------------------------------------------------------------
  assert.equal(sanitizeImageFilename('../../etc/passwd.png'), 'passwd');
  assert.equal(sanitizeImageFilename('My Brand Logo 2026!@#$.PNG'), 'my-brand-logo-2026');
  assert.equal(sanitizeImageFilename('...', 'image'), 'image');

  const pngSample = await createSamplePng(960, 640);
  const validated = validateUploadedImageInput({
    buffer: pngSample,
    category: 'logo',
    declaredMime: 'image/png',
    originalFilename: 'brand-logo.png',
  });
  assert.equal(validated.detectedMime, 'image/png');

  // Reject SVG / non-image
  assert.throws(
    () =>
      validateUploadedImageInput({
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
        category: 'logo',
        declaredMime: 'image/svg+xml',
      }),
    (err: any) => err instanceof SupabaseStorageError && err.statusCode === 400
  );

  // Reject spoofed MIME (text disguised as image/png)
  assert.throws(
    () =>
      validateUploadedImageInput({
        buffer: Buffer.from('not-a-real-png-file-at-all'),
        category: 'portfolio',
        declaredMime: 'image/png',
      }),
    (err: any) => err instanceof SupabaseStorageError && err.code === 'INVALID_IMAGE_SIGNATURE'
  );

  // Reject oversized logo (>2MB)
  assert.throws(
    () =>
      validateUploadedImageInput({
        buffer: Buffer.alloc(2 * 1024 * 1024 + 16, 0),
        category: 'logo',
        declaredMime: 'image/png',
      }),
    (err: any) => err instanceof SupabaseStorageError && err.statusCode === 413
  );

  // ---------------------------------------------------------------------------
  // 3. Simulated Supabase Storage Upload, Public URL, Delete & Legacy Preservation
  // ---------------------------------------------------------------------------
  const uploadedBuckets: string[] = [];
  const capturedUploads: Array<{
    bucket: string;
    path: string;
    contentType?: string;
    cacheControl?: string;
    body: Buffer;
  }> = [];
  const capturedRemoves: Array<{ bucket: string; paths: string[] }> = [];

  const prevEnv = {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET,
    VERCEL: process.env.VERCEL,
  };

  try {
    process.env.SUPABASE_URL = 'https://demo-project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key-not-real';
    process.env.SUPABASE_STORAGE_BUCKET = 'smarttech-media';
    process.env.VERCEL = '1';

    setSupabaseStorageClientFactoryForTest((cfg) => ({
      storage: {
        from(bucketName: string) {
          uploadedBuckets.push(bucketName);
          return {
            async upload(filePath, fileBody, options) {
              capturedUploads.push({
                bucket: bucketName,
                path: filePath,
                contentType: options?.contentType,
                cacheControl: options?.cacheControl,
                body: Buffer.from(fileBody),
              });
              return { data: { path: filePath }, error: null };
            },
            async remove(paths) {
              capturedRemoves.push({ bucket: bucketName, paths: [...paths] });
              return { data: paths, error: null };
            },
            getPublicUrl(filePath) {
              return {
                data: {
                  publicUrl: `${cfg.url}/storage/v1/object/public/${bucketName}/${filePath}`,
                },
              };
            },
          };
        },
      },
    }));

    const status = getSupabaseStorageStatus();
    assert.equal(status.supabaseConfigured, true);
    assert.equal(status.writable, true);
    assert.equal(status.storageMode, 'supabase-storage');
    assert.equal(status.bucketName, 'smarttech-media');
    assert.equal(
      status.publicBaseUrl,
      'https://demo-project.supabase.co/storage/v1/object/public/smarttech-media'
    );

    const supaResult = await uploadOptimizedImage({
      buffer: pngSample,
      category: 'portfolio',
      entityKey: 'omnicommerce',
      originalFilename: 'OmniCommerce Hero!!.png',
      declaredMime: 'image/png',
    });

    assert.equal(supaResult.storageProvider, 'supabase-storage');
    assert.equal(supaResult.mimeType, 'image/webp');
    assert.ok(
      supaResult.url.startsWith(
        'https://demo-project.supabase.co/storage/v1/object/public/smarttech-media/portfolio/'
      ),
      `Unexpected Supabase public URL: ${supaResult.url}`
    );
    assert.ok(supaResult.url.endsWith('.webp'));
    assert.ok(supaResult.variants['480w'], 'Expected 480w responsive variant');
    assert.ok(supaResult.variants['800w'], 'Expected 800w responsive variant');
    assert.ok(capturedUploads.length >= 2, 'Expected primary + responsive variants uploaded');
    for (const up of capturedUploads) {
      assert.equal(up.bucket, 'smarttech-media');
      assert.equal(up.contentType, 'image/webp');
      assert.equal(up.cacheControl, '31536000');
      assert.ok(isWebpMagic(up.body), `Uploaded object ${up.path} must be real WebP binary`);
    }

    // Delete from Supabase Storage
    const delRes = await deleteStorageObjectKeys(supaResult.variantKeys, 'supabase-storage');
    assert.equal(delRes.skippedLegacy, false);
    assert.equal(delRes.deletedCount, supaResult.variantKeys.length);
    assert.equal(capturedRemoves.length, 1);
    assert.equal(capturedRemoves[0].bucket, 'smarttech-media');
    assert.deepEqual(capturedRemoves[0].paths, supaResult.variantKeys);

    // Legacy Cloudflare R2 objects must NEVER be auto-deleted
    const legacyDel = await deleteStorageObjectKeys(['logo/legacy-r2.webp'], 'cloudflare-r2');
    assert.equal(legacyDel.skippedLegacy, true);
    assert.equal(legacyDel.deletedCount, 0);
    assert.equal(capturedRemoves.length, 1, 'Legacy R2 delete must not invoke Supabase remove');
  } finally {
    setSupabaseStorageClientFactoryForTest(null);
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. End-to-End Express HTTP Upload, Rollback, Delete, Public Serving & Restart
  // ---------------------------------------------------------------------------
  const originalStoreRaw = fs.existsSync(ADMIN_STORE_PATH)
    ? fs.readFileSync(ADMIN_STORE_PATH, 'utf-8')
    : null;
  const createdUploadFiles: string[] = [];

  process.env.NODE_ENV = 'test';
  const { app } = await import('../server.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');
  const { AdminStore, adminStore } = await import('../src/server/adminStore.ts');

  const token = issueAdminToken({ email: 'admin@smarttech.id', name: 'Test Admin' });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 4a. Unauthenticated admin media endpoints must return 401
    assert.equal((await fetch(`${baseUrl}/api/admin/media`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/media/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category: 'media', imageData: 'data:image/png;base64,iVBORw0KGgo=' }),
        })
      ).status,
      401
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/media/MED-FAKE`, {
          method: 'DELETE',
        })
      ).status,
      401
    );

    // 4b. Authenticated logo upload via multipart/form-data
    const logoPng = await createSamplePng(400, 400);
    const logoForm = new FormData();
    logoForm.append('file', new Blob([new Uint8Array(logoPng)], { type: 'image/png' }), 'smarttech-logo-new.png');
    logoForm.append('category', 'logo');
    logoForm.append('entityKey', 'brand-logo');

    const logoRes = await fetch(`${baseUrl}/api/upload-logo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: logoForm,
    });
    assert.equal(logoRes.status, 200);
    const logoJson: any = await logoRes.json();
    assert.equal(logoJson.success, true);
    assert.ok(logoJson.url.startsWith('/uploads/logo/') && logoJson.url.endsWith('.webp'));
    assert.equal(logoJson.storageProvider, 'local-filesystem');
    if (Array.isArray(logoJson.data?.variantKeys)) {
      createdUploadFiles.push(...logoJson.data.variantKeys);
    }

    // Verify uploaded logo URL is directly accessible via HTTP 200 as image/webp with immutable cache
    const logoFetch = await fetch(`${baseUrl}${logoJson.url}`);
    assert.equal(logoFetch.status, 200);
    assert.ok((logoFetch.headers.get('content-type') || '').includes('image/webp'));
    assert.ok((logoFetch.headers.get('cache-control') || '').includes('immutable'));
    assert.ok(isWebpMagic(Buffer.from(await logoFetch.arrayBuffer())));

    // 4c. Authenticated portfolio, demo, and profile uploads
    const portfolioPng = await createSamplePng(1000, 620);
    const portForm = new FormData();
    portForm.append('file', new Blob([new Uint8Array(portfolioPng)], { type: 'image/png' }), 'omnicommerce-hero.png');
    portForm.append('category', 'portfolio');
    portForm.append('entityKey', 'omnicommerce');
    const portRes = await fetch(`${baseUrl}/api/admin/media/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: portForm,
    });
    assert.equal(portRes.status, 200);
    const portJson: any = await portRes.json();
    assert.ok(portJson.url.startsWith('/uploads/portfolio/') && portJson.variants['480w'] && portJson.variants['800w']);
    if (Array.isArray(portJson.data?.variantKeys)) createdUploadFiles.push(...portJson.data.variantKeys);

    const demoForm = new FormData();
    demoForm.append('file', new Blob([new Uint8Array(portfolioPng)], { type: 'image/png' }), 'demo-thumb.png');
    demoForm.append('category', 'demo');
    demoForm.append('entityKey', 'DEMO001');
    const demoRes = await fetch(`${baseUrl}/api/admin/media/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: demoForm,
    });
    assert.equal(demoRes.status, 200);
    const demoJson: any = await demoRes.json();
    assert.ok(demoJson.url.startsWith('/uploads/demo/'));
    if (Array.isArray(demoJson.data?.variantKeys)) createdUploadFiles.push(...demoJson.data.variantKeys);

    const profileForm = new FormData();
    profileForm.append('file', new Blob([new Uint8Array(logoPng)], { type: 'image/png' }), 'admin-avatar.png');
    profileForm.append('category', 'profile');
    profileForm.append('entityKey', 'company-profile');
    const profileRes = await fetch(`${baseUrl}/api/admin/media/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: profileForm,
    });
    assert.equal(profileRes.status, 200);
    const profileJson: any = await profileRes.json();
    assert.ok(profileJson.url.startsWith('/uploads/profile/'));
    if (Array.isArray(profileJson.data?.variantKeys)) createdUploadFiles.push(...profileJson.data.variantKeys);

    // 4d. Admin media listing returns assets + portfolioImages + storageStatus
    const listRes = await fetch(`${baseUrl}/api/admin/media`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.status, 200);
    const listJson: any = await listRes.json();
    assert.equal(listJson.success, true);
    assert.ok(Array.isArray(listJson.data.assets) && listJson.data.assets.length >= 4);
    assert.equal(listJson.data.logoUrl, logoJson.url);
    assert.equal(listJson.data.portfolioImages.omnicommerce.url, portJson.url);
    assert.equal(listJson.data.storageStatus.bucketName, 'smarttech-media');

    // 4e. Rollback verification: if DB metadata save fails, newly uploaded Supabase files are automatically removed!
    const rollbackRemoved: string[] = [];
    const origRecord = adminStore.recordUploadedMedia.bind(adminStore);
    process.env.SUPABASE_URL = 'https://rollback-test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'rollback-test-secret';
    process.env.SUPABASE_STORAGE_BUCKET = 'smarttech-media';
    setSupabaseStorageClientFactoryForTest((cfg) => ({
      storage: {
        from(bucketName: string) {
          return {
            async upload(filePath) {
              return { data: { path: filePath }, error: null };
            },
            async remove(paths) {
              rollbackRemoved.push(...paths);
              return { data: paths, error: null };
            },
            getPublicUrl(filePath) {
              return {
                data: { publicUrl: `${cfg.url}/storage/v1/object/public/${bucketName}/${filePath}` },
              };
            },
          };
        },
      },
    }));
    (adminStore as any).recordUploadedMedia = async () => {
      throw new Error('Simulated PostgreSQL write failure');
    };
    try {
      const failForm = new FormData();
      failForm.append('file', new Blob([new Uint8Array(logoPng)], { type: 'image/png' }), 'should-rollback.png');
      failForm.append('category', 'media');
      const failRes = await fetch(`${baseUrl}/api/admin/media/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: failForm,
      });
      assert.equal(failRes.status, 500);
      const failJson: any = await failRes.json();
      assert.equal(failJson.code, 'MEDIA_METADATA_PERSIST_FAILED');
      assert.ok(rollbackRemoved.length >= 1, 'Expected uploaded Supabase files to be rolled back on DB failure');
    } finally {
      (adminStore as any).recordUploadedMedia = origRecord;
      setSupabaseStorageClientFactoryForTest(null);
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      delete process.env.SUPABASE_STORAGE_BUCKET;
    }

    // 4f. Public media config & simulated restart persistence (NO Base64 blobs!)
    const rawDiskStore = fs.readFileSync(ADMIN_STORE_PATH, 'utf-8');
    assert.ok(!rawDiskStore.includes('data:image/'), 'Persisted store must NEVER contain Base64 image blobs');

    const reloadedStore = new AdminStore();
    const reloadedPublic = reloadedStore.getPublicMediaConfig();
    assert.equal(reloadedPublic.logoUrl, logoJson.url, 'Logo URL must survive restart');
    assert.equal(reloadedPublic.portfolioImages.omnicommerce?.url, portJson.url, 'Portfolio URL must survive restart');
    assert.equal(reloadedStore.getSettings().profileImageUrl, profileJson.url, 'Profile URL must survive restart');
    const reloadedDemo1 = reloadedStore.getManagedDemos().find((d) => d.id === 'DEMO001');
    assert.equal(reloadedDemo1?.thumbnail, demoJson.url, 'Demo thumbnail URL must survive restart');

    // 4g. Authenticated DELETE removes asset & reverts logo back to static /public fallback
    const delLogoRes = await fetch(`${baseUrl}/api/admin/media/${encodeURIComponent(logoJson.asset.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delLogoRes.status, 200);
    const delLogoJson: any = await delLogoRes.json();
    assert.equal(delLogoJson.success, true);
    assert.equal(delLogoJson.publicConfig.logoUrl, '/images/smart-tech-logo.png');

    // Static /public/images/smart-tech-logo.png fallback remains untouched & HTTP 200
    assert.equal((await fetch(`${baseUrl}/images/smart-tech-logo.png`)).status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));

    for (const relKey of createdUploadFiles) {
      const fullPath = path.resolve(UPLOADS_DIR, relKey);
      if (fullPath.startsWith(UPLOADS_DIR) && fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    if (fs.existsSync(UPLOADS_DIR)) {
      fs.rmSync(UPLOADS_DIR, { recursive: true, force: true });
    }
    if (originalStoreRaw !== null) {
      fs.writeFileSync(ADMIN_STORE_PATH, originalStoreRaw, 'utf-8');
    }
  }

  console.log('ALL SUPABASE STORAGE & MEDIA PIPELINE TESTS PASSED');
}

runTests().catch((err) => {
  console.error('Supabase storage test failed:', err);
  process.exit(1);
});
