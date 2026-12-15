import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { isServerlessRuntime } from './db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_UPLOADS_ROOT = path.resolve(__dirname, '../../public/uploads');

export const DEFAULT_SUPABASE_STORAGE_BUCKET = 'smarttech-media';

export type MediaUploadCategory = 'logo' | 'profile' | 'portfolio' | 'demo' | 'media';
export type MediaStorageProvider = 'supabase-storage' | 'local-filesystem' | 'cloudflare-r2';

export const ALLOWED_MEDIA_CATEGORIES = new Set<MediaUploadCategory>([
  'logo',
  'profile',
  'portfolio',
  'demo',
  'media',
]);

export const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export const MAX_IMAGE_SIZE_BY_CATEGORY: Record<MediaUploadCategory, number> = {
  logo: 2 * 1024 * 1024, // 2 MB
  profile: 2 * 1024 * 1024, // 2 MB
  portfolio: 5 * 1024 * 1024, // 5 MB
  demo: 5 * 1024 * 1024, // 5 MB
  media: 5 * 1024 * 1024, // 5 MB
};

const REQUIRED_SUPABASE_STORAGE_ENV_VARS = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_STORAGE_BUCKET',
] as const;

export interface SupabaseStorageConfig {
  url: string;
  serviceRoleKey: string;
  bucketName: string;
  publicBaseUrl: string;
}

export interface SupabaseStorageStatus {
  supabaseConfigured: boolean;
  writable: boolean;
  storageMode: 'supabase-storage' | 'local-filesystem' | 'serverless-unconfigured';
  missingEnvVars: string[];
  bucketName: string;
  publicBaseUrl: string | null;
  serverless: boolean;
  message: string;
}

export interface UploadedImageResult {
  id: string;
  category: MediaUploadCategory;
  entityKey?: string;
  originalFilename: string;
  sanitizedBaseName: string;
  objectKey: string;
  variantKeys: string[];
  url: string;
  variants: Record<string, string>;
  mimeType: string;
  sizeBytes: number;
  originalSizeBytes: number;
  width: number | null;
  height: number | null;
  storageProvider: 'supabase-storage' | 'local-filesystem';
  optimizedToWebp: boolean;
  uploadedAt: string;
}

export class SupabaseStorageError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly missingEnvVars?: string[];

  constructor(
    message: string,
    statusCode = 400,
    code = 'UPLOAD_VALIDATION_ERROR',
    missingEnvVars?: string[]
  ) {
    super(message);
    this.name = 'SupabaseStorageError';
    this.statusCode = statusCode;
    this.code = code;
    this.missingEnvVars = missingEnvVars;
  }
}

export interface MinimalSupabaseBucketApi {
  upload(
    filePath: string,
    fileBody: Buffer | Uint8Array,
    options?: {
      contentType?: string;
      cacheControl?: string;
      upsert?: boolean;
    }
  ): Promise<{ data: { path?: string } | null; error: { message: string } | null }>;
  remove(paths: string[]): Promise<{ data: unknown; error: { message: string } | null }>;
  getPublicUrl(filePath: string): { data: { publicUrl: string } };
}

export interface MinimalSupabaseStorageClient {
  storage: {
    from(bucket: string): MinimalSupabaseBucketApi;
  };
}

type SupabaseStorageClientFactory = (config: SupabaseStorageConfig) => MinimalSupabaseStorageClient;
let customSupabaseClientFactory: SupabaseStorageClientFactory | null = null;

/**
 * Allows automated tests to inject an in-memory Supabase Storage client spy
 * without touching live Supabase buckets.
 */
export function setSupabaseStorageClientFactoryForTest(
  factory: SupabaseStorageClientFactory | null
): void {
  customSupabaseClientFactory = factory;
}

export function normalizeSupabaseUrl(raw: string): string | null {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function sanitizeBucketName(rawBucket: string): string {
  const cleaned = (rawBucket || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
  return cleaned || DEFAULT_SUPABASE_STORAGE_BUCKET;
}

export function readSupabaseStorageConfigFromEnv(): {
  config: SupabaseStorageConfig | null;
  missingEnvVars: string[];
  invalidUrl: boolean;
  bucketName: string;
} {
  const rawUrl = (process.env.SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const rawBucket = (process.env.SUPABASE_STORAGE_BUCKET || '').trim();
  const bucketName = sanitizeBucketName(rawBucket || DEFAULT_SUPABASE_STORAGE_BUCKET);

  const missingEnvVars: string[] = [];
  if (!rawUrl) missingEnvVars.push('SUPABASE_URL');
  if (!serviceRoleKey) missingEnvVars.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!rawBucket && missingEnvVars.length > 0) {
    missingEnvVars.push('SUPABASE_STORAGE_BUCKET');
  }

  if (!rawUrl || !serviceRoleKey) {
    return {
      config: null,
      missingEnvVars,
      invalidUrl: false,
      bucketName,
    };
  }

  const normalizedUrl = normalizeSupabaseUrl(rawUrl);
  if (!normalizedUrl) {
    return {
      config: null,
      missingEnvVars: ['SUPABASE_URL'],
      invalidUrl: true,
      bucketName,
    };
  }

  return {
    config: {
      url: normalizedUrl,
      serviceRoleKey,
      bucketName,
      publicBaseUrl: `${normalizedUrl}/storage/v1/object/public/${bucketName}`,
    },
    missingEnvVars: [],
    invalidUrl: false,
    bucketName,
  };
}

export function getSupabaseStorageStatus(): SupabaseStorageStatus {
  const serverless = isServerlessRuntime();
  const { config, missingEnvVars, invalidUrl, bucketName } = readSupabaseStorageConfigFromEnv();

  if (config) {
    return {
      supabaseConfigured: true,
      writable: true,
      storageMode: 'supabase-storage',
      missingEnvVars: [],
      bucketName: config.bucketName,
      publicBaseUrl: config.publicBaseUrl,
      serverless,
      message: `Supabase Storage aktif (bucket: ${config.bucketName}). Seluruh upload gambar otomatis dikonversi ke WebP dan disimpan permanen di Supabase Storage + URL di PostgreSQL.`,
    };
  }

  if (invalidUrl) {
    return {
      supabaseConfigured: false,
      writable: !serverless,
      storageMode: serverless ? 'serverless-unconfigured' : 'local-filesystem',
      missingEnvVars: ['SUPABASE_URL'],
      bucketName,
      publicBaseUrl: null,
      serverless,
      message:
        'SUPABASE_URL tidak valid. Gunakan URL proyek Supabase HTTPS lengkap (contoh: https://xxxx.supabase.co).',
    };
  }

  if (serverless) {
    return {
      supabaseConfigured: false,
      writable: false,
      storageMode: 'serverless-unconfigured',
      missingEnvVars,
      bucketName,
      publicBaseUrl: null,
      serverless: true,
      message: `Supabase Storage belum dikonfigurasi pada environment Vercel (${missingEnvVars.join(', ')}). Aset statis di /public dan URL gambar lama tetap aktif serta aman hingga variabel Supabase Storage diisi.`,
    };
  }

  return {
    supabaseConfigured: false,
    writable: true,
    storageMode: 'local-filesystem',
    missingEnvVars,
    bucketName,
    publicBaseUrl: null,
    serverless: false,
    message:
      `Mode Lokal Development aktif (Supabase Storage belum disetel). Upload gambar dikonversi ke WebP dan disimpan sementara ke /public/uploads + metadata database. Isi SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, dan SUPABASE_STORAGE_BUCKET (${DEFAULT_SUPABASE_STORAGE_BUCKET}) untuk penyimpanan permanen di produksi Vercel.`,
  };
}

export function detectImageMagicMime(buf: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (!buf || buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export function sanitizeImageFilename(rawFilename: string, fallbackPrefix = 'asset'): string {
  const base = path
    .basename(String(rawFilename || ''))
    .replace(/\0/g, '')
    .replace(/\.[a-zA-Z0-9]{1,8}$/, '');

  const normalized = base
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  return normalized || fallbackPrefix;
}

export function sanitizeEntityKey(rawKey?: string): string | undefined {
  if (!rawKey || typeof rawKey !== 'string') return undefined;
  const cleaned = rawKey
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  return cleaned || undefined;
}

export function parseDataUrlImage(dataUrl: string): {
  declaredMime: string;
  buffer: Buffer;
} {
  const matches = String(dataUrl || '').match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/
  );
  if (!matches) {
    throw new SupabaseStorageError(
      'Format data gambar tidak valid. Gunakan file PNG, JPG, atau WebP.',
      400,
      'INVALID_IMAGE_FORMAT'
    );
  }
  const declaredMime = matches[1].toLowerCase();
  const buffer = Buffer.from(matches[2], 'base64');
  return { declaredMime, buffer };
}

export function validateUploadedImageInput(params: {
  buffer: Buffer;
  declaredMime?: string;
  originalFilename?: string;
  category: string;
}): {
  category: MediaUploadCategory;
  detectedMime: 'image/png' | 'image/jpeg' | 'image/webp';
  sanitizedBaseName: string;
  originalFilename: string;
} {
  const rawCategory = String(params.category || 'media').trim().toLowerCase() as MediaUploadCategory;
  if (!ALLOWED_MEDIA_CATEGORIES.has(rawCategory)) {
    throw new SupabaseStorageError(
      'Kategori media tidak valid. Pilih salah satu: logo, profile, portfolio, demo, atau media.',
      400,
      'INVALID_MEDIA_CATEGORY'
    );
  }

  if (!params.buffer || !Buffer.isBuffer(params.buffer) || params.buffer.length === 0) {
    throw new SupabaseStorageError('File gambar kosong atau tidak terbaca.', 400, 'EMPTY_FILE');
  }

  const maxBytes = MAX_IMAGE_SIZE_BY_CATEGORY[rawCategory];
  if (params.buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new SupabaseStorageError(
      `Ukuran file melebihi batas maksimal ${maxMb} MB untuk kategori ${rawCategory}.`,
      413,
      'FILE_TOO_LARGE'
    );
  }

  if (params.declaredMime) {
    const mimeLower = params.declaredMime.toLowerCase().trim();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeLower)) {
      throw new SupabaseStorageError(
        'Format file tidak didukung. Hanya gambar PNG, JPG/JPEG, dan WebP yang diizinkan.',
        400,
        'UNSUPPORTED_MIME_TYPE'
      );
    }
  }

  const detectedMime = detectImageMagicMime(params.buffer);
  if (!detectedMime) {
    throw new SupabaseStorageError(
      'Isi file tidak valid. Pastikan file adalah gambar PNG, JPG, atau WebP asli.',
      400,
      'INVALID_IMAGE_SIGNATURE'
    );
  }

  const rawFilename = String(params.originalFilename || `${rawCategory}.png`).trim();
  const safeOriginalName =
    path.basename(rawFilename).replace(/[\0\r\n]/g, '').slice(0, 120) || `${rawCategory}.png`;
  const sanitizedBaseName = sanitizeImageFilename(safeOriginalName, rawCategory);

  return {
    category: rawCategory,
    detectedMime,
    sanitizedBaseName,
    originalFilename: safeOriginalName,
  };
}

interface OptimizedVariantPayload {
  label: string; // 'primary' | '256w' | '480w' | '512w' | '800w' | '1200w'
  suffix: string; // '' | '-480w' | '-800w' | '-1200w'
  buffer: Buffer;
  contentType: string;
  extension: string;
  width: number | null;
  height: number | null;
}

async function optimizeImageToResponsiveWebP(
  buffer: Buffer,
  category: MediaUploadCategory,
  detectedMime: 'image/png' | 'image/jpeg' | 'image/webp'
): Promise<{
  primary: OptimizedVariantPayload;
  responsive: OptimizedVariantPayload[];
  optimizedToWebp: boolean;
}> {
  const isSmallAsset = category === 'logo' || category === 'profile';
  const targetWidths = isSmallAsset ? [256, 512] : [480, 800, 1200];
  const maxPrimaryWidth = isSmallAsset ? 512 : 1600;
  const webpQuality = isSmallAsset ? 88 : 82;

  try {
    const basePipeline = sharp(buffer, {
      failOn: 'error',
      limitInputPixels: 268402689, // ~16k x 16k guard against decompression bombs
    }).rotate();

    const meta = await basePipeline.metadata();
    const srcWidth = meta.width || null;

    const primaryOut = await basePipeline
      .clone()
      .resize({
        width: maxPrimaryWidth,
        withoutEnlargement: true,
        fit: 'inside',
      })
      .webp({
        quality: webpQuality,
        effort: 4,
        alphaQuality: 95,
      })
      .toBuffer({ resolveWithObject: true });

    const primary: OptimizedVariantPayload = {
      label: 'primary',
      suffix: '',
      buffer: primaryOut.data,
      contentType: 'image/webp',
      extension: 'webp',
      width: primaryOut.info.width || srcWidth,
      height: primaryOut.info.height || meta.height || null,
    };

    const responsive: OptimizedVariantPayload[] = [];
    for (const width of targetWidths) {
      if (srcWidth && width >= srcWidth) continue;
      const resized = await basePipeline
        .clone()
        .resize({
          width,
          withoutEnlargement: true,
          fit: 'inside',
        })
        .webp({
          quality: width <= 480 ? Math.max(76, webpQuality - 4) : webpQuality,
          effort: 4,
          alphaQuality: 95,
        })
        .toBuffer({ resolveWithObject: true });

      responsive.push({
        label: `${width}w`,
        suffix: `-${width}w`,
        buffer: resized.data,
        contentType: 'image/webp',
        extension: 'webp',
        width: resized.info.width || width,
        height: resized.info.height || null,
      });
    }

    return { primary, responsive, optimizedToWebp: true };
  } catch (err: any) {
    console.warn(
      '[SupabaseStorage] Sharp WebP optimization fallback to original validated image:',
      err?.message || err
    );
    const ext = detectedMime === 'image/png' ? 'png' : detectedMime === 'image/webp' ? 'webp' : 'jpg';
    return {
      primary: {
        label: 'primary',
        suffix: '',
        buffer,
        contentType: detectedMime,
        extension: ext,
        width: null,
        height: null,
      },
      responsive: [],
      optimizedToWebp: detectedMime === 'image/webp',
    };
  }
}

function createSupabaseStorageClient(config: SupabaseStorageConfig): MinimalSupabaseStorageClient {
  if (customSupabaseClientFactory) {
    return customSupabaseClientFactory(config);
  }
  return createClient(config.url, config.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function writeLocalUploadSafely(objectKey: string, data: Buffer): void {
  const safeRelative = objectKey.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_UPLOADS_ROOT, safeRelative);
  if (!resolved.startsWith(PUBLIC_UPLOADS_ROOT + path.sep)) {
    throw new SupabaseStorageError('Path penyimpanan lokal tidak valid.', 400, 'INVALID_STORAGE_PATH');
  }
  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(resolved, data);
}

function deleteLocalUploadsSafely(keys: string[]): void {
  for (const key of keys) {
    const safeRelative = String(key || '').replace(/^\/+/, '').trim();
    if (!safeRelative || safeRelative.includes('..')) continue;
    const resolved = path.resolve(PUBLIC_UPLOADS_ROOT, safeRelative);
    if (!resolved.startsWith(PUBLIC_UPLOADS_ROOT + path.sep)) continue;
    try {
      if (fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    } catch (err: any) {
      console.warn(`[SupabaseStorage] Local cleanup warning for ${safeRelative}:`, err?.message || err);
    }
  }
}

/**
 * Main production-safe upload entrypoint:
 * 1. Validates category, MIME, magic bytes, file size, and filename.
 * 2. Optimizes to WebP + responsive widths via Sharp.
 * 3. Uploads permanently to Supabase Storage bucket (or local /public/uploads in non-serverless dev).
 * 4. Fails cleanly with HTTP 503 on Vercel serverless when Supabase Storage env vars are missing.
 */
export async function uploadOptimizedImage(params: {
  buffer: Buffer;
  declaredMime?: string;
  originalFilename?: string;
  category: string;
  entityKey?: string;
}): Promise<UploadedImageResult> {
  const validated = validateUploadedImageInput(params);
  const safeEntityKey = sanitizeEntityKey(params.entityKey);
  const status = getSupabaseStorageStatus();
  const { config } = readSupabaseStorageConfigFromEnv();

  if (!config && status.serverless) {
    throw new SupabaseStorageError(
      status.message,
      503,
      'SUPABASE_STORAGE_NOT_CONFIGURED',
      status.missingEnvVars
    );
  }

  const optimized = await optimizeImageToResponsiveWebP(
    params.buffer,
    validated.category,
    validated.detectedMime
  );

  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const uniqueStamp = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const keyBase = `${validated.category}/${year}/${month}/${validated.sanitizedBaseName}-${uniqueStamp}`;

  const allPayloads = [optimized.primary, ...optimized.responsive];
  const uploadedKeys: string[] = [];
  const variants: Record<string, string> = {};
  let primaryObjectKey = '';
  let primaryUrl = '';

  if (config) {
    const client = createSupabaseStorageClient(config);
    const bucket = client.storage.from(config.bucketName);
    try {
      for (const item of allPayloads) {
        const objectKey = `${keyBase}${item.suffix}.${item.extension}`;
        const { error: uploadError } = await bucket.upload(objectKey, item.buffer, {
          contentType: item.contentType,
          cacheControl: '31536000',
          upsert: false,
        });

        if (uploadError) {
          throw new Error(uploadError.message || 'Gagal mengunggah objek ke Supabase Storage.');
        }

        const publicResult = bucket.getPublicUrl(objectKey);
        const publicUrl =
          publicResult?.data?.publicUrl || `${config.publicBaseUrl}/${objectKey}`;

        uploadedKeys.push(objectKey);
        if (item.label === 'primary') {
          primaryObjectKey = objectKey;
          primaryUrl = publicUrl;
          if (item.width) {
            variants[`${item.width}w`] = publicUrl;
          }
        } else {
          variants[item.label] = publicUrl;
        }
      }
    } catch (err: any) {
      // Roll back partially uploaded variants if an error occurs mid-upload
      if (uploadedKeys.length > 0) {
        await deleteStorageObjectKeys(uploadedKeys, 'supabase-storage').catch(() => {});
      }
      const errMsg = err?.message || 'Gagal mengunggah gambar ke Supabase Storage.';
      console.error('[SupabaseStorage] Upload error:', errMsg);
      throw new SupabaseStorageError(
        `Gagal mengunggah ke Supabase Storage: ${errMsg}`,
        502,
        'SUPABASE_UPLOAD_FAILED'
      );
    }

    return {
      id: `MED-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      category: validated.category,
      entityKey: safeEntityKey,
      originalFilename: validated.originalFilename,
      sanitizedBaseName: validated.sanitizedBaseName,
      objectKey: primaryObjectKey,
      variantKeys: uploadedKeys,
      url: primaryUrl,
      variants,
      mimeType: optimized.primary.contentType,
      sizeBytes: optimized.primary.buffer.length,
      originalSizeBytes: params.buffer.length,
      width: optimized.primary.width,
      height: optimized.primary.height,
      storageProvider: 'supabase-storage',
      optimizedToWebp: optimized.optimizedToWebp,
      uploadedAt: now.toISOString(),
    };
  }

  // Local non-serverless development mode fallback (writes safely under public/uploads/)
  try {
    for (const item of allPayloads) {
      const objectKey = `${keyBase}${item.suffix}.${item.extension}`;
      writeLocalUploadSafely(objectKey, item.buffer);
      const localUrl = `/uploads/${objectKey}`;
      uploadedKeys.push(objectKey);
      if (item.label === 'primary') {
        primaryObjectKey = objectKey;
        primaryUrl = localUrl;
        if (item.width) {
          variants[`${item.width}w`] = localUrl;
        }
      } else {
        variants[item.label] = localUrl;
      }
    }
  } catch (err: any) {
    if (uploadedKeys.length > 0) {
      deleteLocalUploadsSafely(uploadedKeys);
    }
    const code = err?.code;
    if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM') {
      throw new SupabaseStorageError(
        'Filesystem bersifat read-only. Konfigurasikan environment variables Supabase Storage (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET) untuk menyimpan upload secara permanen.',
        503,
        'SUPABASE_STORAGE_NOT_CONFIGURED',
        [...REQUIRED_SUPABASE_STORAGE_ENV_VARS]
      );
    }
    throw new SupabaseStorageError(
      err?.message || 'Gagal menyimpan file gambar di penyimpanan lokal.',
      500,
      'LOCAL_STORAGE_WRITE_FAILED'
    );
  }

  return {
    id: `MED-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    category: validated.category,
    entityKey: safeEntityKey,
    originalFilename: validated.originalFilename,
    sanitizedBaseName: validated.sanitizedBaseName,
    objectKey: primaryObjectKey,
    variantKeys: uploadedKeys,
    url: primaryUrl,
    variants,
    mimeType: optimized.primary.contentType,
    sizeBytes: optimized.primary.buffer.length,
    originalSizeBytes: params.buffer.length,
    width: optimized.primary.width,
    height: optimized.primary.height,
    storageProvider: 'local-filesystem',
    optimizedToWebp: optimized.optimizedToWebp,
    uploadedAt: now.toISOString(),
  };
}

/**
 * Deletes uploaded object keys safely.
 * - For 'supabase-storage': removes keys from the configured Supabase bucket.
 * - For 'local-filesystem': deletes files strictly inside public/uploads/.
 * - For legacy 'cloudflare-r2': NEVER touches or deletes legacy R2 objects automatically.
 */
export async function deleteStorageObjectKeys(
  keys: string[],
  storageProvider: MediaStorageProvider = 'supabase-storage'
): Promise<{ deletedCount: number; skippedLegacy: boolean }> {
  if (!Array.isArray(keys) || keys.length === 0) {
    return { deletedCount: 0, skippedLegacy: false };
  }

  if (storageProvider === 'cloudflare-r2') {
    // Preserve legacy Cloudflare R2 objects untouched by design
    return { deletedCount: 0, skippedLegacy: true };
  }

  const cleanKeys = keys
    .map((key) => String(key || '').replace(/^\/+/, '').trim())
    .filter((key) => Boolean(key) && !key.includes('..'));

  if (cleanKeys.length === 0) {
    return { deletedCount: 0, skippedLegacy: false };
  }

  if (storageProvider === 'local-filesystem') {
    deleteLocalUploadsSafely(cleanKeys);
    return { deletedCount: cleanKeys.length, skippedLegacy: false };
  }

  const { config } = readSupabaseStorageConfigFromEnv();
  if (!config) {
    return { deletedCount: 0, skippedLegacy: false };
  }

  const client = createSupabaseStorageClient(config);
  const { error } = await client.storage.from(config.bucketName).remove(cleanKeys);
  if (error) {
    console.warn('[SupabaseStorage] Remove object warning:', error.message);
    return { deletedCount: 0, skippedLegacy: false };
  }
  return { deletedCount: cleanKeys.length, skippedLegacy: false };
}

export function isSafeMediaUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
