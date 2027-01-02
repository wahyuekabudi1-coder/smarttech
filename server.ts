import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { PaymentGateway } from './src/lib/paymentGateway.ts';
import { ArtopayAdapter } from './src/server/artopayAdapter.ts';
import { AdminStore, adminStore } from './src/server/adminStore.ts';
import {
  auditCrmLeads,
  runLocalJsonLeadCleanup,
  runPostgresLeadCleanup,
} from './src/server/crmLeadCleanup.ts';
import { isSampleContohLead } from './src/lib/crmSampleLead.ts';
import {
  buildDemoCodeWhatsAppMessage,
  buildValidatedWhatsAppUrl,
  isValidWhatsAppPhone,
  resolveLeadDemoCategory,
} from './src/lib/demoRequestWhatsApp.ts';
import { getDemoCategoryForSlug } from './src/lib/demoCategoryMap.ts';
import {
  checkDatabaseHealth,
  classifyPostgresError,
  getDatabaseIdentityDiagnostics,
  getOwnerDemoDbHealthState,
  getPoolDiagnostics,
  isPostgresConfigured,
  isServerlessRuntime,
  pool,
  findActivePendingDemoRequestInPostgres,
  upsertDemoRequestInPostgres,
  upsertDemoRequestInPostgresWithStatus,
  upsertLeadAndActivitiesInPostgres,
} from './src/server/db.ts';
import {
  getSupabaseStorageStatus,
  parseDataUrlImage,
  uploadOptimizedImage,
  deleteStorageObjectKeys,
  SupabaseStorageError,
  MAX_IMAGE_SIZE_BY_CATEGORY,
} from './src/server/supabaseStorage.ts';
import {
  getAdminAuthStatus,
  getConfiguredAdminEmail,
  verifyAdminLogin,
  revokeAdminSessionByToken,
  extractAdminSessionToken,
  extractAllAdminSessionTokens,
  verifyAdminSessionToken,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  verifyAdminCsrf,
  isProductionAuthEnvironment,
  validateAuthStartupConfig,
  requireAdminAuth,
  requirePermission,
  requireSuperAdmin,
  resolveOptionalAdminSession,
  issueImpersonationToken,
  verifyImpersonationToken,
  extractImpersonationToken,
  setImpersonationCookie,
  clearImpersonationCookie,
  checkLoginRateLimit,
  resetLoginRateLimit,
} from './src/server/adminAuth.ts';
import {
  createPortalSession,
  verifyPortalSessionToken,
  revokePortalSessionByToken,
  extractPortalSessionToken,
  setPortalSessionCookie,
  clearPortalSessionCookie,
  verifyPortalCsrf,
} from './src/server/portalAuth.ts';
import {
  ALL_PERMISSIONS,
  VALID_STAFF_ROLES,
  normalizeStaffRole,
} from './src/server/commandPermissions.ts';
import {
  issueDemoAccessSession,
  verifyDemoAccessToken,
  verifyDemoAccessTokenWithStatus,
  getGrantRefForSlug,
  extractDemoAccessToken,
  setDemoAccessCookie,
  clearDemoAccessCookie,
  verifySameOriginCsrf,
  DEMO_SESSION_TTL_MS,
  DEMO_CODE_EXPIRATION_HOURS_DEFAULT,
  DEMO_ACCESS_DURATION_HOURS,
  QUICK_DEMO_ACCESS_DURATION_HOURS,
} from './src/server/demoAccessAuth.ts';
import {
  buildCustomerConfirmationEmail,
  sendEmailNotification,
  dispatchWhatsAppFollowUp,
  createFollowUpRecord,
} from './src/server/emailService.ts';
import {
  getAdminPortalAccessInfo,
  getClientPortalAccessInfo,
  generateTemporaryClientPassword,
  verifyClientPortalEmailPassword,
} from './src/server/portalAccessInfo.ts';
import {
  checkMarketingLoginRateLimit,
  resetMarketingLoginRateLimit,
  issueMarketingToken,
  revokeMarketingToken,
  requireMarketingAuth,
} from './src/server/marketingAuth.ts';
import type {
  DemoAnalyticsEventType,
  Lead,
  LeadNote,
  LeadSourceCategory,
  LeadStatus,
  Project,
  StaffRole,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
  SystemHealthReport,
} from './src/types.ts';
import {
  PRICING_PACKAGE_BY_ID,
  MOBILE_APP_PACKAGE_BY_ID,
  DIGITAL_MARKETING_PACKAGE_BY_ID,
  formatPackagePrice,
  type PricingPackageConfig,
  type PricingTierId,
  type MobileAppPackageConfig,
  type MobileAppTierId,
  type MobilePlatformOption,
  type DigitalMarketingPackageConfig,
  type DigitalMarketingTierId,
} from './src/data/pricingPackages.ts';
import {
  DEFAULT_SERVICE_CATALOG,
  type ServiceCatalogItem,
  type ServiceLineCategory,
} from './src/data/servicesCatalog.ts';
export { adminStore };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
validateAuthStartupConfig();

const PLACEHOLDER_COMPANY_WA_DIGITS = new Set(['6281234567890', '081234567890', '81234567890']);

function normalizeCompanyWhatsAppDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function resolveCompanyWhatsAppConfig(): {
  configured: boolean;
  officialCompanyPhone: string | null;
  normalizedDigits: string | null;
  error?: string;
} {
  const envRaw = (process.env.COMPANY_WHATSAPP_NUMBER || '').trim();
  const isProd = isProductionAuthEnvironment();
  const rawCandidate = isProd
    ? envRaw
    : envRaw || (adminStore.getSettings()?.studioPhone || '').trim();

  if (!rawCandidate) {
    return {
      configured: false,
      officialCompanyPhone: null,
      normalizedDigits: null,
      error: isProd
        ? 'Konfigurasi server belum lengkap: COMPANY_WHATSAPP_NUMBER wajib diatur di Environment Variables production.'
        : 'Nomor WhatsApp resmi perusahaan (COMPANY_WHATSAPP_NUMBER) belum dikonfigurasi.',
    };
  }

  const digits = rawCandidate.replace(/\D/g, '');
  const normalized = normalizeCompanyWhatsAppDigits(rawCandidate);
  if (
    PLACEHOLDER_COMPANY_WA_DIGITS.has(digits) ||
    PLACEHOLDER_COMPANY_WA_DIGITS.has(normalized)
  ) {
    return {
      configured: false,
      officialCompanyPhone: null,
      normalizedDigits: null,
      error: 'Konfigurasi COMPANY_WHATSAPP_NUMBER tidak valid: nomor placeholder tidak diizinkan.',
    };
  }
  if (normalized.length < 8 || normalized.length > 16) {
    return {
      configured: false,
      officialCompanyPhone: null,
      normalizedDigits: null,
      error: 'Konfigurasi COMPANY_WHATSAPP_NUMBER tidak valid: gunakan nomor WhatsApp resmi (8–16 digit).',
    };
  }

  return {
    configured: true,
    officialCompanyPhone: rawCandidate,
    normalizedDigits: normalized,
  };
}

const companyWaStartup = resolveCompanyWhatsAppConfig();
if (!companyWaStartup.configured && isProductionAuthEnvironment()) {
  console.error(`[WhatsAppConfig] CRITICAL CONFIGURATION ERROR: ${companyWaStartup.error}`);
}

const inFlightDemoRegistrations = new Map<string, Promise<any>>();

// ============================================================================
// RATE LIMITER & INPUT VALIDATION HELPERS (Anti-Spam & Security)
// ============================================================================
const publicFormRateBuckets = new Map<string, { timestamps: number[] }>();

function checkPublicFormRateLimit(req: Request, maxRequests = 12, windowMs = 10 * 60 * 1000): { allowed: boolean; retryAfterSec?: number } {
  const xff = req.headers['x-forwarded-for'];
  const ip = typeof xff === 'string' && xff.trim() ? xff.split(',')[0].trim() : (req.ip || req.socket?.remoteAddress || 'unknown');
  const now = Date.now();
  const bucket = publicFormRateBuckets.get(ip) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter(ts => now - ts < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    publicFormRateBuckets.set(ip, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  publicFormRateBuckets.set(ip, bucket);
  return { allowed: true };
}

const codeRedeemRateBuckets = new Map<string, { timestamps: number[] }>();

function checkCodeRedeemRateLimit(req: Request): { allowed: boolean; retryAfterSec?: number } {
  const maxAttempts = process.env.NODE_ENV === 'test' ? 12 : 8;
  const windowMs = 15 * 60 * 1000;
  const xff = req.headers['x-forwarded-for'];
  const ip =
    typeof xff === 'string' && xff.trim()
      ? xff.split(',')[0].trim()
      : req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = codeRedeemRateBuckets.get(ip) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);

  if (bucket.timestamps.length >= maxAttempts) {
    const oldest = bucket.timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    codeRedeemRateBuckets.set(ip, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  codeRedeemRateBuckets.set(ip, bucket);
  return { allowed: true };
}

const VALID_LEAD_SOURCES = new Set<LeadSourceCategory>([
  'Website Demo Request',
  'Website Demo Registration',
  'Quote Request',
  'Contact Form',
  'Digital Marketing & SEO',
  'Homepage',
  'Services',
  'Pricing',
  'Portfolio',
  'Demo Showcase',
  'Consultation',
  'Google Ads',
  'Organic Search',
  'Direct Traffic',
  'Referral',
  'Other',
  'Website',
  'Manual',
  'Rujukan',
]);

const VALID_LEAD_STATUSES = new Set<LeadStatus>([
  'New Lead',
  'Contacted',
  'Follow-up',
  'Negotiation',
  'Won',
  'Lost',
  'New Demo Request',
  'Demo Access Granted',
  'Demo Viewed',
  'Follow-up Required',
  'Interested',
  'Qualified',
  'Proposal Sent',
  'Converted / Won',
  'Lost / Not Interested',
  'New',
  'Uncontacted',
  'Waiting for Response',
  'Consultation Scheduled',
  'Consultation Completed',
  'Converted',
  'Not Interested',
  'Not Qualified',
  'Baru',
  'Belum Dihubungi',
  'Sudah Dihubungi',
  'Tertarik',
  'Follow-up Lagi',
  'Tidak Tertarik',
  'Menjadi Klien',
]);

const ALLOWED_DEMO_SERVICES = new Set<string>([
  'Website Development',
  'Mobile Application Development',
  'E-Commerce Website',
  'Custom Web Application',
  'Digital Marketing',
  'Other',
]);

const ALLOWED_PUBLIC_TRACK_EVENTS = new Set<DemoAnalyticsEventType>([
  'link_opened',
  'registration_viewed',
  'demo_accessed',
]);

const DEMO_CRM_LEAD_STATUSES = new Set<LeadStatus>([
  'New Demo Request',
  'Demo Access Granted',
  'Demo Viewed',
  'Follow-up Required',
  'Contacted',
  'Interested',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Converted / Won',
  'Lost / Not Interested',
  'New',
  'Converted',
  'Not Interested',
]);

function sanitizeLeadSource(raw?: unknown): LeadSourceCategory {
  if (typeof raw === 'string' && VALID_LEAD_SOURCES.has(raw.trim() as LeadSourceCategory)) {
    return raw.trim() as LeadSourceCategory;
  }
  return 'Direct Traffic';
}

function sanitizeSourcePage(raw: unknown, req?: Request): string {
  const candidates = [
    typeof raw === 'string' ? raw.trim() : '',
    typeof req?.headers?.referer === 'string' ? req.headers.referer.trim() : '',
  ];
  for (const val of candidates) {
    if (!val) continue;
    if (/^(javascript|data|vbscript|file):/i.test(val)) continue;
    if (val.startsWith('/')) return val.slice(0, 300);
    try {
      const parsed = new URL(val);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return `${parsed.pathname}${parsed.search}`.slice(0, 300) || '/';
      }
    } catch {
      // Ignore malformed URL
    }
  }
  return '';
}

function deriveLeadFormType(params: {
  explicitFormType?: unknown;
  requestType?: unknown;
  serviceLine?: unknown;
  serviceInterest?: unknown;
  leadSource?: unknown;
  sourcePage?: string;
}): 'demo_request' | 'private_demo_registration' | 'consultation' | 'quote_request' | 'contact' | 'digital_marketing_seo' | 'manual' | 'other' {
  const allowed = new Set([
    'demo_request',
    'private_demo_registration',
    'consultation',
    'quote_request',
    'contact',
    'digital_marketing_seo',
    'manual',
    'other',
  ]);
  if (typeof params.explicitFormType === 'string' && allowed.has(params.explicitFormType.trim())) {
    return params.explicitFormType.trim() as any;
  }
  const reqType = String(params.requestType || '').toLowerCase();
  const srvLine = String(params.serviceLine || '').toLowerCase();
  const srv = String(params.serviceInterest || '').toLowerCase();
  const src = String(params.leadSource || '').toLowerCase();
  const page = String(params.sourcePage || '').toLowerCase();

  if (src.includes('demo registration')) return 'private_demo_registration';
  if (reqType.includes('demo') || src.includes('demo request')) return 'demo_request';
  if (srvLine.includes('digital marketing') || srv.includes('seo') || srv.includes('digital marketing') || src.includes('digital marketing') || page.includes('digital-marketing')) {
    return 'digital_marketing_seo';
  }
  if (reqType.includes('penawaran') || reqType.includes('quote') || src === 'pricing' || src === 'quote request') {
    return 'quote_request';
  }
  if (reqType.includes('informasi') || src === 'contact form' || page.startsWith('/kontak')) {
    return 'contact';
  }
  if (reqType.includes('konsultasi') || src === 'consultation' || page.startsWith('/konsultasi')) {
    return 'consultation';
  }
  return 'other';
}

function csvEscapeCell(val: unknown): string {
  const raw = val === undefined || val === null ? '' : String(val);
  const cleaned = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  // Prevent CSV/Excel formula injection (OWASP CSV Injection defense)
  const neutralized = /^[=+\-@\t]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function isValidEmail(val: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim());
}

function normalizePhoneInput(raw: unknown): { cleaned: string; digits: string } {
  if (!raw) return { cleaned: '', digits: '' };
  const cleaned = String(raw).replace(/[^0-9+]/g, '').trim();
  const digits = cleaned.replace(/\D/g, '');
  return { cleaned, digits };
}

function sanitizeOptionalWebsiteUrl(raw: unknown): { valid: boolean; normalized?: string } {
  if (raw === undefined || raw === null) return { valid: true };
  const str = String(raw).trim();
  if (!str) return { valid: true };
  if (str.length > 250) return { valid: false };
  // Block dangerous schemes
  if (/^(javascript|data|vbscript|file):/i.test(str)) return { valid: false };
  const candidate = /^https?:\/\//i.test(str) ? str : `https://${str}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { valid: false };
    if (!parsed.hostname || !parsed.hostname.includes('.')) return { valid: false };
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false };
  }
}

function sanitizeSafeAssetUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return null;
  } catch {
    return null;
  }
}

function escapeCsvCell(value: unknown): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function getRequestSiteOrigin(req: Request): string {
  const protoRaw = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = protoRaw === 'http' || protoRaw === 'https' ? protoRaw : 'https';
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim();
  if (!host || /[\s/\\]/.test(host)) return '';
  return `${proto}://${host}`;
}

function serializePublicDemoPreview(demo: ReturnType<typeof adminStore.resolveDemoBySlug>) {
  if (!demo) return null;
  return {
    id: demo.id,
    name: demo.name,
    category: demo.category,
    shortDescription: demo.shortDescription,
    slug: demo.slug,
    aliases: demo.aliases || [],
    targetRoute: demo.targetRoute,
    demoUrl: demo.demoUrl,
    thumbnail: demo.thumbnail,
    thumbnailVariants: demo.thumbnailVariants,
    accentColor: demo.accentColor,
    active: demo.active,
  };
}

// Initialize Artopay Payment Engine
export const artopayAdapter = new ArtopayAdapter();
export const paymentGateway = new PaymentGateway(artopayAdapter);

// Configure middleware with rawBody capture for cryptographic signature verification & image uploads
app.use(express.json({
  limit: '15mb',
  verify: (req: any, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Ensure AdminStore is synchronized with PostgreSQL if running in a distributed / serverless environment
app.use('/api', async (req: Request, _res: Response, next: NextFunction) => {
  try {
    // Routes that use targeted indexed PostgreSQL queries, pure write-only tracking,
    // or cached public configuration avoid blocking on full 19-table global sync.
    const skipGlobalSync =
      req.path === '/demo-access/verify' ||
      req.path.startsWith('/demo-access/content/') ||
      req.path.startsWith('/demo-access/resolve/') ||
      req.path === '/demo-access/register' ||
      req.path === '/demo-access/redeem' ||
      req.path === '/demo-access/logout' ||
      req.path === '/demo-access/check-status' ||
      req.path === '/demo-access/track' ||
      req.path === '/public/media-config' ||
      req.path === '/admin/marketing-demo/config' ||
      req.path === '/owner-demo-codes' ||
      req.path.startsWith('/owner-demo-codes/');
    if (!skipGlobalSync) {
      await adminStore.syncFromPostgresIfStale();
      (req as any).__pgSynced = true;
    }
  } catch (_) {}
  next();
});

// Ensure SEO files (robots.txt & sitemap.xml) always return exact MIME types and never fall through to SPA HTML
app.get('/robots.txt', (_req: Request, res: Response) => {
  const candidates = [
    path.join(__dirname, 'public', 'robots.txt'),
    path.join(__dirname, 'dist', 'robots.txt'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
  if (filePath) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(fs.readFileSync(filePath, 'utf8'));
  }
  return res.status(404).type('text/plain').send('robots.txt not found');
});

app.get('/sitemap.xml', (_req: Request, res: Response) => {
  const candidates = [
    path.join(__dirname, 'public', 'sitemap.xml'),
    path.join(__dirname, 'dist', 'sitemap.xml'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
  if (filePath) {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(fs.readFileSync(filePath, 'utf8'));
  }
  return res.status(404).type('text/plain').send('sitemap.xml not found');
});

// Serve static assets from /public, /images, and root-level image/favicon files with appropriate Cache-Control
app.use(
  '/images/demo',
  express.static(path.join(__dirname, 'public', 'images', 'demo'), {
    maxAge: '1y',
    immutable: true,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  })
);
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'public', 'uploads'), {
    maxAge: '1y',
    immutable: true,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  })
);
app.use(
  '/images',
  express.static(path.join(__dirname, 'public', 'images'), {
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      if (filePath.includes(`${path.sep}demo${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
      }
    },
  })
);
app.use(
  '/public',
  express.static(path.join(__dirname, 'public'), {
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      if (filePath.includes(`${path.sep}demo${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
      }
    },
  })
);
app.use('/images', (_req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'Asset gambar tidak ditemukan.' });
});
app.get(
  ['/favicon*', '/apple-touch-icon*', '/android-chrome-*', '/icon-*', '/site.webmanifest', '/smart-tech-logo*', '/screen.png'],
  (req, res, next) => {
    const safeBaseName = path.basename(req.path);
    const candidates = [
      path.join(__dirname, 'public', safeBaseName),
      path.join(__dirname, safeBaseName),
    ];
    const filePath = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
    if (filePath) {
      if (safeBaseName === 'site.webmanifest') {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      }
      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
      return res.sendFile(filePath);
    }
    next();
  }
);

// ============================================================================
// 1. SYSTEM HEALTH & ARTOPAY GATEWAY STATUS
// ============================================================================
app.get('/api/health', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const checkMode = typeof req.query.check === 'string' ? req.query.check.trim().toLowerCase() : '';
  const dbHealth = await checkDatabaseHealth({
    includeWriteProbe: false,
    skipPing: checkMode === 'pool',
    bypassCache: req.query.fresh === '1',
  });
  const isDegraded =
    dbHealth.configured && dbHealth.status === 'connection_failed';
  res.status(isDegraded ? 503 : 200).json({
    status: isDegraded ? 'degraded' : 'ok',
    brand: 'Smart Tech Indonesia',
    model: 'Lead Generation & Consultation',
    uptime: process.uptime(),
    database: dbHealth,
    paymentGateway: {
      provider: 'Artopay',
      sandbox: artopayAdapter.isSandboxMode(),
      maskedKey: artopayAdapter.getMaskedKey(),
      totalOrders: paymentGateway.getAllOrders().length
    },
    timestamp: new Date().toISOString()
  });
});

app.get(
  '/api/admin/database/health',
  requireAdminAuth,
  requireSuperAdmin,
  async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const dbHealth = await checkDatabaseHealth({
      includeWriteProbe: true,
      bypassCache: true,
    });
    const ok =
      !dbHealth.configured ||
      (dbHealth.connected && dbHealth.readable && dbHealth.writable !== false);
    return res.status(dbHealth.status === 'connection_failed' ? 503 : 200).json({
      success: ok,
      database: dbHealth,
      timestamp: new Date().toISOString(),
    });
  }
);

// ============================================================================
// 1.5 PUBLIC PRICING & SERVICES CATALOG APIS (Read-only, returns active sorted)
// ============================================================================
app.get('/api/pricing', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: adminStore.getPricingPackages(false),
  });
});

app.get('/api/pricing/mobile-application', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: adminStore.getMobileAppPackages(false),
  });
});

app.get('/api/pricing/digital-marketing', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: adminStore.getDigitalMarketingPackages(false),
  });
});

app.get('/api/services', (req: Request, res: Response) => {
  const rawCat = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const category: ServiceLineCategory | undefined =
    rawCat === 'website-development' ||
    rawCat === 'mobile-application' ||
    rawCat === 'digital-marketing'
      ? rawCat
      : undefined;
  res.json({
    success: true,
    data: adminStore.getServiceCatalog(category, false),
  });
});

// ============================================================================
// 2. CHECKOUT & PAYMENT LINK CREATION (Priority 3 & 4)
// ============================================================================
app.post('/api/checkout', async (req: Request, res: Response) => {
  try {
    const impToken = extractImpersonationToken(req);
    if (impToken) {
      const impCheck = verifyImpersonationToken(impToken);
      if (impCheck.valid && impCheck.payload) {
        adminStore.logImpersonationActivity(impCheck.payload.impId, {
          action: 'BLOCKED_PAYMENT_CHECKOUT',
          path: '/api/checkout',
          details: 'Percobaan checkout/pembayaran diblokir saat sesi View as Client',
          blocked: true,
        });
        await adminStore.flushToStorage();
        return res.status(403).json({
          success: false,
          code: 'IMPERSONATION_SENSITIVE_ACTION_BLOCKED',
          error: 'Aksi pembayaran dan checkout diblokir secara ketat selama mode View as Client.',
        });
      }
    }

    const { customerName, customerEmail, customerPhone, items, returnUrl, callbackUrl, referralCode } = req.body;

    if (!customerName || !customerEmail) {
      return res.status(400).json({
        success: false,
        error: 'Customer name and email are required for checkout'
      });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Order must contain at least one valid item'
      });
    }

    const cleanReferralCode =
      typeof referralCode === 'string' && referralCode.trim()
        ? referralCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
        : undefined;

    const order = await paymentGateway.createCheckoutOrder({
      customerName,
      customerEmail,
      customerPhone,
      items,
      returnUrl,
      callbackUrl,
      referralCode: cleanReferralCode,
    });

    res.status(201).json({
      success: true,
      orderId: order.orderId,
      grossAmount: order.grossAmount,
      baseAmount: order.baseAmount,
      uniqueCode: order.uniqueCode,
      currency: order.currency,
      paymentUrl: order.paymentUrl,
      status: order.status,
      expiresAt: order.expiresAt
    });
  } catch (err: any) {
    console.error('[API /api/checkout] Error:', err.message);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to process checkout and create Artopay payment link'
    });
  }
});

// ============================================================================
// 3. ARTOPAY WEBHOOK NOTIFICATION ENDPOINT (Priority 6)
// ============================================================================
app.post('/api/payment/artopay/webhook', async (req: any, res: Response) => {
  try {
    const signature = req.headers['x-artopay-signature'] || req.headers['x-signature'] || '';
    const timestamp = req.headers['x-artopay-timestamp'] || req.headers['x-timestamp'] || '';

    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}), 'utf8');

    const result = await paymentGateway.handleWebhook(rawBody, signature as string, timestamp as string);

    if (result.success && !result.isDuplicate && result.orderId) {
      try {
        const order = paymentGateway.getOrder(result.orderId);
        if (order) {
          if (order.status === 'PAID') {
            adminStore.recordPaymentCommission({
              orderId: order.orderId,
              grossAmount: order.grossAmount,
              netPaymentReceived: order.grossAmount,
              orderCustomerEmail: order.customerEmail,
              explicitReferralCode: order.referralCode,
              transactionRef: `ORDER:${order.orderId}`,
              paymentStageLabel: 'Checkout Payment',
              actor: 'ArtoPay Webhook',
            });
            await adminStore.flushToStorage();
          } else if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
            const cancelledCount = adminStore.cancelCommissionsForOrder(
              order.orderId,
              order.status === 'REFUNDED' ? 'Refunded' : 'Cancelled',
              `Webhook status ${order.status}`,
              'ArtoPay Webhook'
            );
            if (cancelledCount > 0) {
              await adminStore.flushToStorage();
            }
          }
        }
      } catch (commErr: any) {
        console.error('[WebhookCommission] Error processing order commission:', commErr?.message || commErr);
      }
    }

    res.status(result.statusCode).json({
      success: result.success,
      message: result.message,
      orderId: result.orderId,
      isDuplicate: result.isDuplicate || false
    });
  } catch (err: any) {
    console.error('[API /api/payment/artopay/webhook] Persistence/processing error:', err?.message || err);
    res.status(500).json({
      success: false,
      message: 'Failed to persist webhook event. Please retry.'
    });
  }
});

// ============================================================================
// 4. ORDER STATUS LOOKUP
// ============================================================================
app.get('/api/payment/status/:orderId', (req: Request, res: Response) => {
  const order = paymentGateway.getOrder(req.params.orderId as string);
  if (!order) {
    return res.status(404).json({ success: false, error: 'Order not found' });
  }

  res.json({
    success: true,
    order: {
      orderId: order.orderId,
      status: order.status,
      grossAmount: order.grossAmount,
      baseAmount: order.baseAmount,
      uniqueCode: order.uniqueCode,
      paymentMethod: order.paymentMethod,
      paidAt: order.paidAt,
      paymentUrl: order.paymentUrl,
      expiresAt: order.expiresAt,
      disputeReason: order.disputeReason
    }
  });
});

app.get('/api/orders', requireAdminAuth, requirePermission('finance.view'), (_req: Request, res: Response) => {
  res.json({
    success: true,
    total: paymentGateway.getAllOrders().length,
    orders: paymentGateway.getAllOrders()
  });
});

// ============================================================================
// 5. SECURE SANDBOX SIMULATION (Priority 5: Blocked in Production)
// ============================================================================
app.post('/api/payment/simulate', (req: Request, res: Response) => {
  // Priority 5: Strictly prohibit simulation in production environment
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      success: false,
      error: 'SECURITY_BLOCKED: Payment simulation is strictly prohibited in production environment'
    });
  }

  // Reject frontend parameter bypass (e.g. body.simulate = true) without admin secret
  const adminSecret = req.headers['x-admin-key'] || req.headers['authorization'];
  const expectedSecret = process.env.ADMIN_SIMULATION_KEY || 'sandbox_test_token';

  const isAuthorized = adminSecret === expectedSecret || adminSecret === `Bearer ${expectedSecret}`;
  if (!isAuthorized) {
    return res.status(401).json({
      success: false,
      error: 'UNAUTHORIZED: Simulation requires valid server administration credentials'
    });
  }

  const { orderId } = req.body;
  if (!orderId) {
    return res.status(400).json({ success: false, error: 'Missing orderId' });
  }

  try {
    const updated = paymentGateway.simulatePayment(orderId, true);
    res.json({
      success: true,
      message: 'Sandbox payment successfully simulated',
      order: updated
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ============================================================================
// 6. SUPABASE STORAGE MEDIA & LOGO UPLOAD API (Protected Admin Only + Public Config)
// ============================================================================
const mediaUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB hard cap (logo/profile further capped at 2 MB inside validator)
    files: 1,
  },
});

function runSingleFileUpload(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('multipart/form-data')) {
      resolve();
      return;
    }
    mediaUploadMiddleware.single('file')(req, res, (err: any) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          reject(new SupabaseStorageError('Ukuran file melebihi batas maksimal 5 MB.', 413, 'FILE_TOO_LARGE'));
          return;
        }
        reject(new SupabaseStorageError(err.message || 'Gagal membaca file upload.', 400, 'UPLOAD_PARSE_ERROR'));
        return;
      }
      resolve();
    });
  });
}

let publicMediaConfigCache: { data: any; expiresAt: number } | null = null;

// Public lightweight endpoint returning permanent persisted Supabase Storage/local URLs with /public fallbacks
app.get('/api/public/media-config', async (_req: Request, res: Response) => {
  try {
    const now = Date.now();
    if (publicMediaConfigCache && now < publicMediaConfigCache.expiresAt) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return res.json({
        success: true,
        data: publicMediaConfigCache.data,
      });
    }
    await adminStore.reconcileMediaAssetsFromPostgres();
    const config = adminStore.getPublicMediaConfig();
    publicMediaConfigCache = { data: config, expiresAt: now + 30_000 };
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      success: true,
      data: config,
    });
  } catch (err: any) {
    res.json({
      success: true,
      data: {
        logoUrl: '/images/smart-tech-logo.png',
        logoVersion: 1,
        portfolioImages: {},
      },
    });
  }
});

async function handleMediaStatusRequest(_req: Request, res: Response) {
  await adminStore.syncFromPostgresIfStale();
  await adminStore.reconcileMediaAssetsFromPostgres();
  const storageStatus = getSupabaseStorageStatus();
  const publicConfig = adminStore.getPublicMediaConfig();
  const allMedia = adminStore.getMediaAssets();

  res.json({
    success: true,
    data: {
      writable: storageStatus.writable,
      supabaseConfigured: storageStatus.supabaseConfigured,
      storageMode: storageStatus.storageMode,
      missingEnvVars: storageStatus.missingEnvVars,
      bucketName: storageStatus.bucketName,
      publicBaseUrl: storageStatus.publicBaseUrl,
      serverless: storageStatus.serverless,
      defaultLogoUrl: '/images/smart-tech-logo.png',
      activeLogoUrl: publicConfig.logoUrl,
      activeLogoVersion: publicConfig.logoVersion,
      activeProfileImageUrl: publicConfig.profileImageUrl || null,
      portfolioImages: publicConfig.portfolioImages,
      totalMediaAssets: allMedia.length,
      supportedFormats: ['image/png', 'image/jpeg', 'image/webp'],
      maxSizeBytes: MAX_IMAGE_SIZE_BY_CATEGORY,
      message: storageStatus.message,
    },
  });
}

app.get('/api/upload-logo/status', requireAdminAuth, handleMediaStatusRequest);
app.get('/api/admin/media/status', requireAdminAuth, handleMediaStatusRequest);

app.get('/api/admin/media', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    await adminStore.syncFromPostgresIfStale();
    await adminStore.reconcileMediaAssetsFromPostgres();
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const assets = adminStore.getMediaAssets(category);
    const publicConfig = adminStore.getPublicMediaConfig();
    const storageStatus = getSupabaseStorageStatus();
    res.json({
      success: true,
      total: assets.length,
      data: {
        assets,
        portfolioImages: publicConfig.portfolioImages,
        logoUrl: publicConfig.logoUrl,
        logoVersion: publicConfig.logoVersion,
        profileImageUrl: publicConfig.profileImageUrl || null,
        storageStatus,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal memuat daftar media.' });
  }
});

async function executeAdminMediaUpload(
  req: Request,
  res: Response,
  forcedCategory?: 'logo'
) {
  try {
    await runSingleFileUpload(req, res);

    const category = forcedCategory || String(req.body?.category || 'media').trim().toLowerCase();
    const entityKey =
      forcedCategory === 'logo'
        ? 'brand-logo'
        : typeof req.body?.entityKey === 'string'
        ? req.body.entityKey
        : undefined;

    let buffer: Buffer;
    let declaredMime: string | undefined;
    let originalFilename: string;

    const uploadedFile = (req as any).file as Express.Multer.File | undefined;
    if (uploadedFile && uploadedFile.buffer) {
      buffer = uploadedFile.buffer;
      declaredMime = uploadedFile.mimetype;
      originalFilename = uploadedFile.originalname || `${category}.png`;
    } else if (typeof req.body?.imageData === 'string' && req.body.imageData.trim()) {
      const parsed = parseDataUrlImage(req.body.imageData);
      buffer = parsed.buffer;
      declaredMime = parsed.declaredMime;
      originalFilename =
        typeof req.body?.fileName === 'string' && req.body.fileName.trim()
          ? req.body.fileName.trim()
          : `${category}.png`;
    } else {
      return res.status(400).json({
        success: false,
        code: 'MISSING_FILE',
        error: 'File gambar belum dipilih atau kosong.',
      });
    }

    const uploaded = await uploadOptimizedImage({
      buffer,
      declaredMime,
      originalFilename,
      category,
      entityKey,
    });

    const actor =
      ((req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin') as string;
    const mediaRecord = {
      id: uploaded.id,
      category: uploaded.category,
      entityKey: uploaded.entityKey,
      originalFilename: uploaded.originalFilename,
      objectKey: uploaded.objectKey,
      variantKeys: uploaded.variantKeys,
      url: uploaded.url,
      variants: uploaded.variants,
      mimeType: uploaded.mimeType,
      sizeBytes: uploaded.sizeBytes,
      originalSizeBytes: uploaded.originalSizeBytes,
      width: uploaded.width,
      height: uploaded.height,
      storageProvider: uploaded.storageProvider,
      optimizedToWebp: uploaded.optimizedToWebp,
      uploadedBy: actor,
      createdAt: uploaded.uploadedAt,
      updatedAt: uploaded.uploadedAt,
    };

    let previousUrl: string | undefined;
    try {
      const recorded = await adminStore.recordUploadedMedia(mediaRecord, actor);
      previousUrl = recorded.previousUrl;
    } catch (persistErr: any) {
      // Rollback newly uploaded storage files if PostgreSQL/store metadata save fails
      await deleteStorageObjectKeys(uploaded.variantKeys, uploaded.storageProvider).catch(() => {});
      console.error(
        '[MediaUpload] Metadata persistence failed; rolled back uploaded storage keys:',
        persistErr?.message || persistErr
      );
      return res.status(500).json({
        success: false,
        code: 'MEDIA_METADATA_PERSIST_FAILED',
        error:
          'Upload dibatalkan otomatis karena gagal menyimpan metadata gambar ke PostgreSQL. Aset lama tetap aman.',
      });
    }

    const version = Date.now();

    console.log(
      `[MediaUpload] ${uploaded.category} berhasil diunggah ke ${uploaded.storageProvider}: ${uploaded.url} (${uploaded.originalSizeBytes}B -> ${uploaded.sizeBytes}B ${uploaded.mimeType})`
    );

    return res.json({
      success: true,
      message:
        uploaded.storageProvider === 'supabase-storage'
          ? 'Gambar berhasil dioptimalkan ke WebP dan disimpan permanen ke Supabase Storage!'
          : 'Gambar berhasil dioptimalkan ke WebP dan disimpan ke Mode Lokal Development.',
      url: uploaded.url,
      variants: uploaded.variants,
      storageProvider: uploaded.storageProvider,
      optimizedToWebp: uploaded.optimizedToWebp,
      bytes: uploaded.sizeBytes,
      originalBytes: uploaded.originalSizeBytes,
      width: uploaded.width,
      height: uploaded.height,
      version,
      previousUrl: previousUrl || null,
      asset: mediaRecord,
      data: mediaRecord,
    });
  } catch (err: any) {
    if (err instanceof SupabaseStorageError) {
      return res.status(err.statusCode).json({
        success: false,
        code: err.code,
        error: err.message,
        missingEnvVars: err.missingEnvVars,
        defaultLogoUrl: '/images/smart-tech-logo.png',
      });
    }
    console.error('[MediaUpload] Unexpected error:', err?.message || err);
    return res.status(500).json({
      success: false,
      code: 'MEDIA_UPLOAD_FAILED',
      error: err?.message || 'Gagal mengunggah dan memproses gambar.',
    });
  }
}

app.post('/api/admin/media/upload', requireAdminAuth, async (req: Request, res: Response) => {
  await executeAdminMediaUpload(req, res);
});

app.post('/api/upload-logo', requireAdminAuth, async (req: Request, res: Response) => {
  await executeAdminMediaUpload(req, res, 'logo');
});

app.delete('/api/admin/media/:id', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    await adminStore.syncFromPostgresIfStale();
    await adminStore.reconcileMediaAssetsFromPostgres();
    const assetId = String(req.params.id || '').trim();
    if (!assetId) {
      return res.status(400).json({ success: false, error: 'ID aset media tidak valid.' });
    }

    const actor =
      ((req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin') as string;
    const removed = await adminStore.deleteMediaAsset(assetId, actor);
    if (!removed) {
      return res.status(404).json({ success: false, error: 'Aset media tidak ditemukan.' });
    }

    const keysToDelete =
      Array.isArray(removed.variantKeys) && removed.variantKeys.length > 0
        ? removed.variantKeys
        : removed.objectKey
        ? [removed.objectKey]
        : [];

    const cleanup = await deleteStorageObjectKeys(keysToDelete, removed.storageProvider);
    const publicConfig = adminStore.getPublicMediaConfig();

    return res.json({
      success: true,
      deletedId: removed.id,
      deletedObjectCount: cleanup.deletedCount,
      skippedLegacyRemoteDelete: cleanup.skippedLegacy,
      publicConfig,
      message: cleanup.skippedLegacy
        ? 'Referensi aset media dihapus dari daftar Admin (objek legacy tidak dihapus otomatis).'
        : 'Aset media berhasil dihapus dari penyimpanan dan database.',
    });
  } catch (err: any) {
    console.error('[MediaDelete] Unexpected error:', err?.message || err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Gagal menghapus aset media.',
    });
  }
});

// ============================================================================
// 6.5 ADMIN AUTHENTICATION ENDPOINTS
// ============================================================================
app.get('/api/admin/auth/status', async (_req: Request, res: Response) => {
  try {
    const status = await getAdminAuthStatus();
    res.json({ success: true, data: status });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Gagal memeriksa status autentikasi' });
  }
});

app.post('/api/admin/auth/login', async (req: Request, res: Response) => {
  if (!verifyAdminCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_CSRF_INVALID',
      error: 'Permintaan login ditolak oleh validasi keamanan origin/CSRF.',
    });
  }

  const rate = checkLoginRateLimit(req);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak percobaan login. Silakan coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }

  const { email, password } = req.body || {};
  const result = await verifyAdminLogin(email, password, req);
  if (!result.success || !result.token) {
    return res.status(result.statusCode || 401).json({
      success: false,
      code: result.code,
      error: result.error,
    });
  }

  resetLoginRateLimit(req);
  setAdminSessionCookie(req, res, result.token);
  res.json({
    success: true,
    message: 'Login berhasil.',
    token: result.token,
    expiresAt: result.expiresAt,
    user: result.user,
  });
});

app.post('/api/admin/auth/logout', async (req: Request, res: Response) => {
  if (!verifyAdminCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_CSRF_INVALID',
      error: 'Permintaan logout ditolak oleh validasi keamanan origin/CSRF.',
    });
  }

  const candidates = extractAllAdminSessionTokens(req);
  let actorEmail = 'admin@smarttech.id';
  for (const c of candidates) {
    const check = await verifyAdminSessionToken(c.token).catch(() => null);
    if (check?.valid && check.session?.email) {
      actorEmail = check.session.email;
    }
    await revokeAdminSessionByToken(c.token, 'logout');
  }
  clearAdminSessionCookie(req, res);

  if (candidates.length > 0) {
    adminStore.logActivity(actorEmail, 'Auth', 'Logout Admin', 'Keluar dari CRM Dashboard', {
      skipNormalizedSync: true,
    });
  }
  res.json({ success: true, message: 'Berhasil keluar dari sesi admin.' });
});

app.post('/api/admin/auth/lockout', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const adminUser = (req as any).adminUser;
    const candidates = extractAllAdminSessionTokens(req);
    const activeToken = (req as any).adminSessionToken as string | undefined;
    const tokensToRevoke = new Set<string>(candidates.map((c) => c.token));
    if (activeToken) tokensToRevoke.add(activeToken);

    for (const token of tokensToRevoke) {
      await revokeAdminSessionByToken(token, 'lockout', { strict: true });
    }

    clearAdminSessionCookie(req, res);
    if (adminUser?.email) {
      adminStore.logActivity(
        adminUser.email,
        'Auth',
        'Lockout Admin',
        'Dashboard Admin dikunci secara manual oleh administrator',
        { skipNormalizedSync: true }
      );
    }

    res.json({
      success: true,
      locked: true,
      message: 'Dashboard Admin telah dikunci. Silakan login kembali untuk membuka akses.',
    });
  } catch (err: any) {
    console.error('[AdminAuth] Failed manual lockout:', err?.message || 'unknown error');
    res.status(503).json({
      success: false,
      code: 'ADMIN_AUTH_UNAVAILABLE',
      error: 'Gagal mengunci sesi admin karena database sementara tidak tersedia. Silakan coba lagi.',
    });
  }
});

app.get('/api/admin/auth/me', requireAdminAuth, (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser;
  const sessionMeta = (req as any).adminSessionMeta || {};
  res.json({
    success: true,
    user: {
      userId: adminUser.userId,
      email: adminUser.email,
      name: adminUser.name,
      role: adminUser.role,
      permissions: Array.isArray(adminUser.permissions) ? adminUser.permissions : [],
    },
    session: {
      id: adminUser.sid,
      expiresAt: sessionMeta.expiresAt,
      lastActivityAt: sessionMeta.lastActivityAt,
    },
  });
});

// ============================================================================
// 6.6 PORTAL TEMPORARY ACCESS INFO ENDPOINTS (Client Portal Testing Only)
// Disabled by default in production. Admin credentials are never exposed.
// ============================================================================
app.get('/api/portal-access-info/admin', async (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 120 : 30, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak permintaan. Coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }
  try {
    const data = await getAdminPortalAccessInfo(req);
    return res.json({ success: true, data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Gagal memuat informasi akses Portal Admin.' });
  }
});

app.get('/api/portal-access-info/client', async (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 120 : 30, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak permintaan. Coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }
  try {
    const data = await getClientPortalAccessInfo(req);
    return res.json({ success: true, data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Gagal memuat informasi akses Portal Client.' });
  }
});

app.post('/api/portal-access-info/client/generate-temp', async (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 60 : 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak permintaan. Coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }
  try {
    const result = await generateTemporaryClientPassword(req);
    if (!result.success) {
      return res.status(403).json({ success: false, error: result.error });
    }
    return res.status(201).json({
      success: true,
      message: 'Password sementara Portal Client berhasil dibuat dan disimpan sebagai hash aman.',
      data: result.data,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Gagal membuat password sementara.' });
  }
});

// ============================================================================
// 6.7 PUBLIC REFERRAL ATTRIBUTION & ISOLATED MARKETING PORTAL APIS
// (Placed strictly BEFORE /api/admin requireAdminAuth boundary)
// ============================================================================
app.get('/api/referral/resolve/:code', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const rawCode = String(req.params.code || '').trim();
  if (!rawCode || rawCode.length > 32) {
    return res.status(400).json({ success: false, valid: false, error: 'Kode referral tidak valid.' });
  }
  const account = adminStore.resolveMarketingByReferralCode(rawCode, true);
  const settings = adminStore.getReferralSettings();
  if (!account) {
    return res.status(404).json({
      success: false,
      valid: false,
      error: 'Kode referral tidak ditemukan atau tidak aktif.',
    });
  }
  return res.json({
    success: true,
    valid: true,
    data: {
      referralCode: account.referralCode,
      marketingName: account.name,
      attributionWindowDays: settings.attributionWindowDays,
      allowManualReferralCode: settings.allowManualReferralCode,
    },
  });
});

app.post('/api/referral/track-click', async (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 120 : 40, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({ success: false, error: 'Terlalu banyak permintaan pelacakan referral.' });
  }
  await adminStore.syncFromPostgresIfStale();
  const codeRaw = typeof req.body?.referralCode === 'string' ? req.body.referralCode.trim() : '';
  if (!codeRaw || codeRaw.length > 32) {
    return res.status(400).json({ success: false, tracked: false, error: 'Kode referral tidak valid.' });
  }
  const result = adminStore.trackReferralClick({
    referralCode: codeRaw,
    sourcePage: typeof req.body?.sourcePage === 'string' ? req.body.sourcePage.trim().slice(0, 300) : undefined,
    landingPage: typeof req.body?.landingPage === 'string' ? req.body.landingPage.trim().slice(0, 300) : undefined,
    visitorKey: typeof req.body?.visitorKey === 'string' ? req.body.visitorKey.trim().slice(0, 80) : undefined,
  });
  if (!result.tracked) {
    return res.status(404).json({ success: false, tracked: false, error: 'Kode referral tidak ditemukan atau tidak aktif.' });
  }
  await adminStore.flushToStorage();
  const settings = adminStore.getReferralSettings();
  return res.json({
    success: true,
    tracked: true,
    data: {
      referralCode: result.referralCode,
      marketingName: result.marketingName,
      attributionWindowDays: settings.attributionWindowDays,
    },
  });
});

app.post('/api/marketing/auth/login', async (req: Request, res: Response) => {
  const rate = checkMarketingLoginRateLimit(req);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak percobaan login. Silakan coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }

  await adminStore.syncFromPostgresIfStale();
  const { email, password } = req.body || {};
  const authRes = adminStore.authenticateMarketingUser(
    typeof email === 'string' ? email : '',
    typeof password === 'string' ? password : ''
  );

  if (!authRes.success || !authRes.account) {
    return res.status(authRes.code === 'MARKETING_ACCOUNT_INACTIVE' ? 403 : 401).json({
      success: false,
      code: authRes.code,
      error: authRes.error || 'Email atau password marketing tidak sesuai.',
    });
  }

  resetMarketingLoginRateLimit(req);
  const { token, expiresAt } = issueMarketingToken({
    id: authRes.account.id,
    email: authRes.account.email,
    name: authRes.account.name,
    referralCode: authRes.account.referralCode,
  });
  await adminStore.flushToStorage();

  return res.json({
    success: true,
    message: 'Login Marketing Dashboard berhasil.',
    token,
    expiresAt,
    user: authRes.account,
  });
});

app.post('/api/marketing/auth/logout', requireMarketingAuth, async (req: Request, res: Response) => {
  const token = (req as any).marketingToken as string;
  if (token) {
    revokeMarketingToken(token);
    await adminStore.flushToStorage();
  }
  return res.json({ success: true, message: 'Berhasil keluar dari sesi Marketing Dashboard.' });
});

app.get('/api/marketing/auth/me', requireMarketingAuth, (req: Request, res: Response) => {
  const user = (req as any).marketingUser;
  return res.json({ success: true, user });
});

app.get('/api/marketing/dashboard', requireMarketingAuth, (req: Request, res: Response) => {
  const user = (req as any).marketingUser;
  const dashboard = adminStore.getMarketingDashboardData(user.id);
  if (!dashboard) {
    return res.status(404).json({ success: false, error: 'Akun marketing tidak ditemukan.' });
  }
  return res.json({ success: true, data: dashboard });
});

// ============================================================================
// 6.8 PUBLIC SUPPORT CENTER TICKET SUBMISSION & SECURE TRACKING
// (Placed strictly BEFORE /api/admin requireAdminAuth boundary)
// ============================================================================
const ALLOWED_SUPPORT_CATEGORIES = new Set<SupportTicketCategory>([
  'Sales Inquiry',
  'Technical Support',
  'General Inquiry',
  'Project Revision',
  'Billing & Payment',
]);
const ALLOWED_SUPPORT_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
]);

app.post('/api/support/tickets', async (req: Request, res: Response) => {
  const maxReqs = process.env.NODE_ENV === 'test' ? 60 : 12;
  const rate = checkPublicFormRateLimit(req, maxReqs, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      message: `Terlalu banyak permintaan support dari jaringan Anda. Mohon tunggu ${rate.retryAfterSec} detik.`,
    });
  }

  const body = req.body || {};
  if (
    (typeof body._hp === 'string' && body._hp.trim().length > 0) ||
    (typeof body.website_url === 'string' && body.website_url.trim().length > 0)
  ) {
    return res.status(400).json({ success: false, message: 'Permintaan tidak valid.' });
  }
  if (typeof body.formLoadedAt === 'number' && body.formLoadedAt > 0) {
    const elapsedMs = Date.now() - body.formLoadedAt;
    if (elapsedMs >= 0 && elapsedMs < 900) {
      return res.status(400).json({
        success: false,
        message: 'Pengiriman terlalu cepat. Mohon periksa kembali data Anda.',
      });
    }
  }

  const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
  const cleanEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const cleanCompany = typeof body.company === 'string' ? body.company.trim().slice(0, 140) : undefined;
  const cleanPhone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : undefined;
  const cleanSubject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const cleanDesc = typeof body.description === 'string' ? body.description.trim() : '';
  const rawCategory = typeof body.category === 'string' ? body.category.trim() : '';
  const category: SupportTicketCategory = ALLOWED_SUPPORT_CATEGORIES.has(rawCategory as SupportTicketCategory)
    ? (rawCategory as SupportTicketCategory)
    : 'General Inquiry';

  if (cleanName.length < 2 || cleanName.length > 120) {
    return res.status(400).json({ success: false, field: 'fullName', message: 'Nama lengkap wajib diisi (2–120 karakter).' });
  }
  if (!cleanEmail || !isValidEmail(cleanEmail) || cleanEmail.length > 160) {
    return res.status(400).json({ success: false, field: 'email', message: 'Email aktif tidak valid.' });
  }
  if (cleanSubject.length < 3 || cleanSubject.length > 160) {
    return res.status(400).json({ success: false, field: 'subject', message: 'Subjek wajib diisi (3–160 karakter).' });
  }
  if (cleanDesc.length < 10 || cleanDesc.length > 3000) {
    return res.status(400).json({ success: false, field: 'message', message: 'Deskripsi kebutuhan/kendala minimal 10 karakter.' });
  }

  let safeAttachment:
    | { fileName: string; mimeType: string; sizeBytes: number; previewDataUrl?: string }
    | undefined;
  if (body.attachmentMeta && typeof body.attachmentMeta === 'object') {
    const att = body.attachmentMeta;
    const fileName = typeof att.fileName === 'string' ? att.fileName.trim().slice(0, 140) : '';
    const mimeType = typeof att.mimeType === 'string' ? att.mimeType.trim().toLowerCase() : '';
    const sizeBytes = Number(att.sizeBytes) || 0;
    if (fileName && mimeType) {
      if (!ALLOWED_SUPPORT_ATTACHMENT_MIMES.has(mimeType)) {
        return res.status(400).json({
          success: false,
          message: 'Format lampiran harus berupa PNG, JPG, WebP, atau PDF.',
        });
      }
      if (sizeBytes <= 0 || sizeBytes > 2 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          message: 'Ukuran lampiran maksimal 2 MB.',
        });
      }
      const previewDataUrl =
        typeof att.previewDataUrl === 'string' &&
        (att.previewDataUrl.startsWith('data:image/png;base64,') ||
          att.previewDataUrl.startsWith('data:image/jpeg;base64,') ||
          att.previewDataUrl.startsWith('data:image/webp;base64,')) &&
        att.previewDataUrl.length < 3_000_000
          ? att.previewDataUrl
          : undefined;
      safeAttachment = { fileName, mimeType, sizeBytes, previewDataUrl };
    }
  }

  await adminStore.syncFromPostgresIfStale();
  const ticket = adminStore.createSupportTicket(
    {
      name: cleanName,
      email: cleanEmail,
      company: cleanCompany,
      phone: cleanPhone,
      category,
      subject: cleanSubject,
      description: cleanDesc,
      attachmentMeta: safeAttachment,
      source: body.source === 'about_support' ? 'about_support' : 'floating_support',
    },
    'Customer Support Center'
  );
  await adminStore.flushToStorage();

  let confirmationEmailStatus: 'sent' | 'recorded_in_system' = 'recorded_in_system';
  try {
    const mailRes = await sendEmailNotification({
      to: cleanEmail,
      subject: `Tiket Support ${ticket.ticketNumber} Diterima — PT. SmartTech Digital Indonesia`,
      text: `Halo ${cleanName},\n\nTerima kasih telah menghubungi SmartTech Customer Support.\n\nNomor Tiket: ${ticket.ticketNumber}\nKategori: ${ticket.category}\nSubjek: ${ticket.subject}\nStatus: ${ticket.status}\n\nAnda dapat memantau progres tiket melalui panel SmartTech Support Center dengan memasukkan Nomor Tiket dan Email ini.\n\nSalam,\nTim SmartTech Digital Indonesia`,
    });
    if (mailRes.status === 'sent') {
      confirmationEmailStatus = 'sent';
    }
  } catch {
    // keep recorded_in_system status
  }

  return res.status(201).json({
    success: true,
    message: `Tiket support ${ticket.ticketNumber} berhasil dibuat.`,
    data: {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      status: ticket.status,
      category: ticket.category,
      priority: ticket.priority,
      email: ticket.email,
      createdAt: ticket.createdAt,
      confirmationEmailStatus,
    },
  });
});

app.post('/api/support/tickets/track', async (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 60 : 20, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      message: `Terlalu banyak permintaan pengecekan tiket. Mohon tunggu ${rate.retryAfterSec} detik.`,
    });
  }

  const ticketNumber = typeof req.body?.ticketNumber === 'string' ? req.body.ticketNumber.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!ticketNumber || !email || !isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      message: 'Nomor Tiket dan Email yang digunakan saat pengajuan wajib diisi.',
    });
  }

  await adminStore.syncFromPostgresIfStale();
  const found = adminStore.lookupPublicSupportTicket(ticketNumber, email);
  if (!found) {
    return res.status(404).json({
      success: false,
      message: 'Tiket tidak ditemukan. Pastikan Nomor Tiket dan alamat Email sesuai.',
    });
  }

  return res.json({
    success: true,
    data: {
      id: found.id,
      ticketNumber: found.ticketNumber,
      name: found.name,
      email: found.email,
      company: found.company,
      category: found.category,
      subject: found.subject,
      priority: found.priority,
      status: found.status,
      assignedTo: found.assignedTo,
      createdAt: found.createdAt,
      updatedAt: found.updatedAt,
      resolvedAt: found.resolvedAt,
      messages: found.messages,
    },
  });
});

app.post('/api/support/tickets/track/reply', async (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 40 : 15, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      message: `Terlalu banyak balasan. Mohon tunggu ${rate.retryAfterSec} detik.`,
    });
  }

  const ticketNumber = typeof req.body?.ticketNumber === 'string' ? req.body.ticketNumber.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (!ticketNumber || !email || !isValidEmail(email) || message.length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Nomor Tiket, Email, dan isi balasan wajib diisi.',
    });
  }

  await adminStore.syncFromPostgresIfStale();
  const found = adminStore.lookupPublicSupportTicket(ticketNumber, email);
  if (!found) {
    return res.status(404).json({
      success: false,
      message: 'Tiket tidak ditemukan atau email tidak cocok.',
    });
  }
  if (found.status === 'Closed') {
    return res.status(400).json({
      success: false,
      message: 'Tiket ini sudah ditutup (Closed). Silakan buat tiket baru jika butuh bantuan lanjutan.',
    });
  }

  const resReply = adminStore.addSupportTicketReply(found.id, {
    senderType: 'customer',
    senderName: found.name,
    senderRole: 'Pelanggan',
    message: message.slice(0, 2000),
  });
  await adminStore.flushToStorage();

  return res.json({
    success: true,
    message: 'Balasan Anda telah ditambahkan ke tiket.',
    data: resReply ? adminStore.lookupPublicSupportTicket(ticketNumber, email) : null,
  });
});

// Lightweight private-cache protection + built-in gzip compression for Admin/Command JSON APIs
const attachAdminPerfMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
  res.setHeader('Vary', 'Accept-Encoding, Cookie');
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip')) {
    return next();
  }
  const origJson = res.json.bind(res);
  res.json = ((body: any) => {
    try {
      const payload = JSON.stringify(body);
      if (payload.length >= 1024 && !res.headersSent) {
        const compressed = zlib.gzipSync(Buffer.from(payload, 'utf8'));
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', String(compressed.length));
        return res.send(compressed);
      }
    } catch (_) {
      // Fall back to standard JSON response
    }
    return origJson(body);
  }) as any;
  return next();
};

app.use('/api/admin', attachAdminPerfMiddleware);
app.use('/api/command', attachAdminPerfMiddleware);

// Enforce Admin Auth globally for ALL remaining /api/admin/* routes
app.use('/api/admin', requireAdminAuth);

// Backend-enforced granular RBAC on existing /api/admin/* modules
app.use('/api/admin', (req: Request, res: Response, next: NextFunction) => {
  const adminUser = (req as any).adminUser as { role?: StaffRole; permissions?: string[] } | undefined;
  if (!adminUser) return next();
  if (adminUser.role === 'SUPER_ADMIN') return next();

  const p = req.path || '';
  const method = req.method.toUpperCase();
  const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method);

  // Strict server-side confinement for MARKETING role:
  // Only allow auth, notifications, marketing-demo summary/config, and assigned demo-approvals read/notes/status.
  // Explicitly block ALL other admin endpoints, approvals, code generation, assignment, delete, and system settings.
  if (adminUser.role === 'MARKETING') {
    const isAuth = p.startsWith('/auth');
    const isNotifications = p.startsWith('/notifications');
    const isMarketingDemo = p.startsWith('/marketing-demo');
    const isDemoApprovalsList = method === 'GET' && p === '/demo-approvals';
    const isDemoApprovalsDetail =
      method === 'GET' && /^\/demo-approvals\/[^/]+(\/history)?$/.test(p);
    const isDemoApprovalsFollowUpNote =
      method === 'POST' && /^\/demo-approvals\/[^/]+\/notes$/.test(p);
    const isDemoApprovalsMarketingStatus =
      method === 'PATCH' && /^\/demo-approvals\/[^/]+\/marketing-status$/.test(p);

    if (
      isAuth ||
      isNotifications ||
      isMarketingDemo ||
      isDemoApprovalsList ||
      isDemoApprovalsDetail ||
      isDemoApprovalsFollowUpNote ||
      isDemoApprovalsMarketingStatus
    ) {
      return next();
    }

    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN_INSUFFICIENT_ROLE',
      error:
        'Akses ditolak: akun Marketing hanya dapat mengakses permintaan demo yang ditugaskan kepadanya.',
    });
  }

  let required: import('./src/types.ts').PermissionKey | null = null;

  if (p.startsWith('/notifications')) required = 'notifications.view';
  else if (p === '/dashboard' || p.startsWith('/reports')) required = 'command.overview';
  else if (p.startsWith('/leads') || p.startsWith('/consultations') || p.startsWith('/proposals') || p.startsWith('/marketing')) {
    required = isWrite ? 'crm.manage' : 'crm.view';
  } else if (p.startsWith('/demo-approvals') || p.startsWith('/demo-leads') || p.startsWith('/demos')) {
    required = isWrite ? 'demo.manage' : 'demo.view';
  } else if (p.startsWith('/clients')) {
    required = isWrite ? 'clients.manage' : 'clients.view';
  } else if (p.startsWith('/projects') || p.startsWith('/documents') || p.startsWith('/calendar')) {
    required = isWrite ? 'projects.manage' : 'projects.view';
  } else if (p.startsWith('/invoices')) {
    required = isWrite ? 'finance.manage' : 'finance.view';
  } else if (p.startsWith('/activity-logs')) {
    required = 'activity.view';
  } else if (p.startsWith('/pricing') || p.startsWith('/services') || p.startsWith('/settings') || p.startsWith('/media')) {
    required = 'settings.manage';
  }

  if (!required) return next();
  return requirePermission(required)(req, res, next);
});

// ============================================================================
// 6.9 SMARTTECH CENTRAL COMMAND CENTER APIS (/api/command/*)
// Protected strictly by requireAdminAuth + role permission enforcement
// ============================================================================
app.post('/api/command/impersonation/exit', async (req: Request, res: Response) => {
  if (!verifyAdminCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_CSRF_INVALID',
      error: 'Permintaan ditolak oleh validasi origin/CSRF.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const impToken = extractImpersonationToken(req);
  const adminTokens = extractAllAdminSessionTokens(req);
  let impCheck = impToken ? verifyImpersonationToken(impToken) : null;
  let adminCheck: Awaited<ReturnType<typeof verifyAdminSessionToken>> | null = null;
  for (const c of adminTokens) {
    const r = await verifyAdminSessionToken(c.token);
    if (r.valid && r.session) {
      adminCheck = r;
      break;
    }
  }

  if (!impCheck?.valid && !adminCheck?.valid) {
    clearImpersonationCookie(req, res);
    return res.status(401).json({
      success: false,
      code: 'ADMIN_AUTH_REQUIRED',
      error: 'Sesi admin atau View as Client tidak ditemukan.',
    });
  }

  const actor = adminCheck?.session?.email || impCheck?.payload?.superAdminEmail || 'Owner / Super Admin';
  if (impCheck?.valid && impCheck.payload) {
    adminStore.endImpersonationSession(impCheck.payload.impId, 'manual_exit', actor);
  } else {
    const activeSessions = adminStore.getActiveImpersonationSessions();
    for (const s of activeSessions) {
      if (!adminCheck?.session?.email || s.superAdminEmail.toLowerCase() === adminCheck.session.email.toLowerCase()) {
        adminStore.endImpersonationSession(s.id, 'manual_exit', actor);
      }
    }
  }
  await adminStore.flushToStorage();
  clearImpersonationCookie(req, res);
  return res.json({
    success: true,
    message: 'Mode View as Client telah diakhiri. Anda kembali ke SmartTech Command Center.',
  });
});

app.use('/api/command', requireAdminAuth);

app.get('/api/command/overview', requirePermission('command.overview'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  adminStore.syncCommandAlerts();
  adminStore.syncDemoExpirationNotifications();
  const orders = paymentGateway.getAllOrders();
  const overview = adminStore.getCommandOverview(orders);
  await adminStore.flushToStorage();
  return res.json({ success: true, data: overview });
});

app.get('/api/command/clients', requirePermission('clients.view'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  return res.json({ success: true, data: adminStore.getGlobalClientsSummary() });
});

app.get('/api/command/clients/:id', requirePermission('clients.view'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const dossier = adminStore.getClientCommandDossier(String(req.params.id || ''), paymentGateway.getAllOrders());
  if (!dossier) {
    return res.status(404).json({ success: false, error: 'Klien tidak ditemukan.' });
  }
  return res.json({ success: true, data: dossier });
});

app.post('/api/command/clients/:id/impersonate', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const clientId = String(req.params.id || '').trim();
  const client = adminStore.getClientById(clientId);
  if (!client) {
    return res.status(404).json({ success: false, error: 'Klien tidak ditemukan.' });
  }

  const adminUser = (req as any).adminUser;
  const impId = `IMP-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  const nowIso = new Date().toISOString();
  const { token, tokenHash, expiresAt } = issueImpersonationToken({
    impId,
    superAdminEmail: adminUser.email,
    superAdminName: adminUser.name,
    clientId: client.id,
  });

  const session = adminStore.createImpersonationSession({
    id: impId,
    tokenHash,
    superAdminEmail: adminUser.email,
    superAdminName: adminUser.name,
    clientId: client.id,
    clientName: client.name,
    clientCompany: client.company,
    startedAt: nowIso,
    expiresAt,
  });
  await adminStore.flushToStorage();

  setImpersonationCookie(req, res, token);
  return res.status(201).json({
    success: true,
    message: `Mode View as Client aktif untuk ${client.company || client.name}.`,
    token,
    data: {
      impersonationId: session.id,
      clientId: client.id,
      clientName: client.name,
      clientCompany: client.company,
      expiresAt,
      redirectUrl: '/portal',
    },
  });
});

app.get('/api/command/impersonation/active', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const token = extractImpersonationToken(req);
  if (!token) {
    return res.json({ success: true, active: false });
  }
  const check = verifyImpersonationToken(token);
  if (!check.valid || !check.record) {
    await adminStore.flushToStorage();
    return res.json({ success: true, active: false });
  }
  return res.json({
    success: true,
    active: true,
    data: {
      id: check.record.id,
      clientId: check.record.clientId,
      clientName: check.record.clientName,
      clientCompany: check.record.clientCompany,
      superAdminEmail: check.record.superAdminEmail,
      startedAt: check.record.startedAt,
      expiresAt: check.record.expiresAt,
    },
  });
});

app.post('/api/command/impersonation/:id/revoke', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const impId = String(req.params.id || '').trim();
  const actor = (req as any).adminUser?.email || 'Owner / Super Admin';
  const active = adminStore.getActiveImpersonationSessions().find((s) => s.id === impId);
  if (!active) {
    return res.status(404).json({ success: false, error: 'Sesi View as Client aktif tidak ditemukan.' });
  }
  const ended = adminStore.endImpersonationSession(impId, 'manual_exit', actor);
  await adminStore.flushToStorage();
  const currentImpToken = extractImpersonationToken(req);
  const currentCheck = currentImpToken ? verifyImpersonationToken(currentImpToken) : null;
  if (currentCheck?.valid && currentCheck.payload?.impId === impId) {
    clearImpersonationCookie(req, res);
  }
  return res.json({
    success: true,
    message: `Sesi View as Client ${impId} telah dihentikan.`,
    data: ended ? (({ tokenHash: _omit, ...safe }) => safe)(ended) : null,
  });
});

app.get('/api/command/projects', requirePermission('projects.view'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  return res.json({ success: true, data: adminStore.getCommandProjectsMonitor() });
});

app.patch('/api/command/projects/:id/stage', requirePermission('projects.manage'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const validStages = new Set(['Planning', 'Design', 'Development', 'Testing', 'Review', 'Deployment', 'Completed']);
  const stage = typeof req.body?.stage === 'string' ? req.body.stage.trim() : '';
  if (!validStages.has(stage)) {
    return res.status(400).json({ success: false, error: 'Stage proyek tidak valid.' });
  }
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateProjectStage(
    String(req.params.id || ''),
    stage as NonNullable<Project['stage']>,
    actor
  );
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan.' });
  }
  await adminStore.flushToStorage();
  return res.json({ success: true, message: `Stage proyek diubah ke ${stage}.`, data: updated });
});

app.get('/api/command/support/tickets', requirePermission('support.view'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const tickets = adminStore.getAllSupportTickets({
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    assignedTo: typeof req.query.assignedTo === 'string' ? req.query.assignedTo : undefined,
    clientId: typeof req.query.clientId === 'string' ? req.query.clientId : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
  });
  return res.json({ success: true, total: tickets.length, data: tickets });
});

app.get('/api/command/support/tickets/:id', requirePermission('support.view'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const ticket = adminStore.getSupportTicketById(String(req.params.id || ''));
  if (!ticket) {
    return res.status(404).json({ success: false, error: 'Tiket support tidak ditemukan.' });
  }
  return res.json({ success: true, data: ticket });
});

app.post('/api/command/support/tickets', requirePermission('support.manage'), async (req: Request, res: Response) => {
  const body = req.body || {};
  const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
  const cleanEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const cleanSubject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const cleanDesc = typeof body.description === 'string' ? body.description.trim() : '';
  if (!cleanName || !cleanEmail || !isValidEmail(cleanEmail) || !cleanSubject || !cleanDesc) {
    return res.status(400).json({ success: false, error: 'Nama, email valid, subjek, dan deskripsi wajib diisi.' });
  }
  const category = ALLOWED_SUPPORT_CATEGORIES.has(body.category) ? body.category : 'General Inquiry';
  const validPriorities = new Set<SupportTicketPriority>(['Low', 'Normal', 'High', 'Urgent']);
  const priority = validPriorities.has(body.priority) ? body.priority : 'Normal';
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const ticket = adminStore.createSupportTicket(
    {
      name: cleanName,
      email: cleanEmail,
      company: typeof body.company === 'string' ? body.company.trim() : undefined,
      phone: typeof body.phone === 'string' ? body.phone.trim() : undefined,
      clientId: typeof body.clientId === 'string' ? body.clientId.trim() : undefined,
      projectId: typeof body.projectId === 'string' ? body.projectId.trim() : undefined,
      category,
      subject: cleanSubject,
      description: cleanDesc,
      priority,
      source: 'admin_manual',
    },
    actor
  );
  await adminStore.flushToStorage();
  return res.status(201).json({ success: true, data: ticket });
});

app.post('/api/command/support/tickets/:id/reply', requirePermission('support.manage'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) {
    return res.status(400).json({ success: false, error: 'Isi balasan tidak boleh kosong.' });
  }
  const validStatuses = new Set<SupportTicketStatus>([
    'Submitted',
    'In Progress',
    'Waiting for Customer',
    'Resolved',
    'Closed',
  ]);
  const nextStatus = validStatuses.has(req.body?.nextStatus) ? (req.body.nextStatus as SupportTicketStatus) : undefined;
  const adminUser = (req as any).adminUser;
  const result = adminStore.addSupportTicketReply(String(req.params.id || ''), {
    senderType: 'staff',
    senderName: adminUser.name || adminUser.email,
    senderRole: adminUser.role,
    message: message.slice(0, 3000),
    isInternal: Boolean(req.body?.isInternal),
    nextStatus,
  });
  if (!result) {
    return res.status(404).json({ success: false, error: 'Tiket support tidak ditemukan.' });
  }
  await adminStore.flushToStorage();
  return res.status(201).json({ success: true, data: result.ticket });
});

app.patch('/api/command/support/tickets/:id', requirePermission('support.manage'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const validStatuses = new Set<SupportTicketStatus>([
    'Submitted',
    'In Progress',
    'Waiting for Customer',
    'Resolved',
    'Closed',
  ]);
  const validPriorities = new Set<SupportTicketPriority>(['Low', 'Normal', 'High', 'Urgent']);
  const status = validStatuses.has(req.body?.status) ? (req.body.status as SupportTicketStatus) : undefined;
  const priority = validPriorities.has(req.body?.priority) ? (req.body.priority as SupportTicketPriority) : undefined;
  const assignedTo = typeof req.body?.assignedTo === 'string' ? req.body.assignedTo : undefined;
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const updated = adminStore.updateSupportTicket(
    String(req.params.id || ''),
    { status, priority, assignedTo },
    actor
  );
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Tiket support tidak ditemukan.' });
  }
  await adminStore.flushToStorage();
  return res.json({ success: true, data: updated });
});

app.post('/api/command/support/tickets/:id/takeover', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const adminUser = (req as any).adminUser;
  const updated = adminStore.takeOverSupportTicket(
    String(req.params.id || ''),
    adminUser.name || adminUser.email || 'Owner / Super Admin'
  );
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Tiket support tidak ditemukan.' });
  }
  await adminStore.flushToStorage();
  return res.json({
    success: true,
    message: `Tiket ${updated.ticketNumber} telah diambil alih oleh Super Admin.`,
    data: updated,
  });
});

app.get('/api/command/finance', requirePermission('finance.view'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const invoices = adminStore.getAllInvoices();
  const orders = paymentGateway.getAllOrders();
  const overview = adminStore.getCommandOverview(orders);
  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueInvoices = invoices.filter(
    (inv) =>
      (inv.status === 'Menunggu Pembayaran' || inv.status === 'Jatuh Tempo') &&
      inv.dueDate &&
      inv.dueDate < todayStr
  );
  return res.json({
    success: true,
    data: {
      summary: overview.finance,
      invoices,
      orders,
      overdueInvoices,
    },
  });
});

app.get('/api/command/team', requirePermission('team.view'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const overview = adminStore.getCommandOverview(paymentGateway.getAllOrders());
  const staffUsers = adminStore.getStaffUsers();
  const studioMembers = adminStore.getSettings().teamMembers || [];
  const marketingAccounts = adminStore.getAllMarketingAccounts();
  return res.json({
    success: true,
    data: {
      staffUsers,
      studioMembers,
      marketingAccounts,
      workload: overview.teamPerformance.members,
    },
  });
});

app.get('/api/command/activities', requirePermission('activity.view'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const moduleFilter = typeof req.query.module === 'string' ? req.query.module.trim() : 'all';
  const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim() : 'all';
  const userFilter = typeof req.query.user === 'string' ? req.query.user.trim().toLowerCase() : '';
  const actionFilter = typeof req.query.action === 'string' ? req.query.action.trim().toLowerCase() : '';
  const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom.trim() : '';
  const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const staffUsers = adminStore.getStaffUsers();
  const clients = adminStore.getAllClients();
  const ownerEmail = (process.env.ADMIN_EMAIL || getConfiguredAdminEmail() || '').toLowerCase();

  const resolveActorRole = (actorName: string, moduleName: string): string => {
    const clean = (actorName || '').trim().toLowerCase();
    if (!clean || clean === 'system' || clean.includes('command center') || clean.includes('website')) {
      return 'SYSTEM';
    }
    if (clean === ownerEmail || clean.includes('super admin') || clean.includes('owner')) {
      return 'SUPER_ADMIN';
    }
    const staffMatch = staffUsers.find(
      (u) => u.email.toLowerCase() === clean || u.name.toLowerCase() === clean
    );
    if (staffMatch) return staffMatch.role;
    const clientMatch = clients.find(
      (c) => c.email.toLowerCase() === clean || c.name.toLowerCase() === clean || c.company.toLowerCase() === clean
    );
    if (clientMatch || moduleName === 'Portal') return 'CLIENT';
    return 'ADMIN';
  };

  let logs = adminStore.getActivityLogs(500).map((l) => ({
    ...l,
    userRole: resolveActorRole(l.user, l.module),
  }));

  if (moduleFilter && moduleFilter !== 'all') {
    logs = logs.filter((l) => l.module.toLowerCase() === moduleFilter.toLowerCase());
  }
  if (roleFilter && roleFilter !== 'all') {
    logs = logs.filter((l) => l.userRole.toLowerCase() === roleFilter.toLowerCase());
  }
  if (userFilter) {
    logs = logs.filter((l) => l.user.toLowerCase().includes(userFilter));
  }
  if (actionFilter) {
    logs = logs.filter((l) => l.action.toLowerCase().includes(actionFilter));
  }
  if (dateFrom) {
    const fromMs = Date.parse(`${dateFrom}T00:00:00.000Z`);
    if (Number.isFinite(fromMs)) {
      logs = logs.filter((l) => Date.parse(l.timestamp) >= fromMs);
    }
  }
  if (dateTo) {
    const toMs = Date.parse(`${dateTo}T23:59:59.999Z`);
    if (Number.isFinite(toMs)) {
      logs = logs.filter((l) => Date.parse(l.timestamp) <= toMs);
    }
  }
  if (search) {
    logs = logs.filter(
      (l) =>
        l.user.toLowerCase().includes(search) ||
        l.action.toLowerCase().includes(search) ||
        l.details.toLowerCase().includes(search) ||
        l.module.toLowerCase().includes(search) ||
        l.userRole.toLowerCase().includes(search)
    );
  }
  return res.json({
    success: true,
    data: {
      activities: logs.slice(0, 250),
      activeImpersonations: adminStore.getActiveImpersonationSessions().map((s) => ({
        id: s.id,
        superAdminEmail: s.superAdminEmail,
        superAdminName: s.superAdminName,
        clientId: s.clientId,
        clientName: s.clientName,
        clientCompany: s.clientCompany,
        startedAt: s.startedAt,
        expiresAt: s.expiresAt,
        activitiesCount: (s.activities || []).length,
      })),
    },
  });
});

app.get('/api/command/notifications', requirePermission('notifications.view'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  adminStore.syncCommandAlerts();
  adminStore.syncDemoExpirationNotifications();
  await adminStore.flushToStorage();
  const notifications = adminStore.getNotifications(100);
  return res.json({
    success: true,
    unreadCount: notifications.filter((n) => !n.read).length,
    data: notifications,
  });
});

app.get('/api/command/system-health', requirePermission('system_health.view'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  let dbConnected = false;
  let dbLatencyMs: number | null = null;
  let dbError: string | undefined;

  if (isPostgresConfigured && pool) {
    const start = Date.now();
    try {
      await pool.query('SELECT 1');
      dbConnected = true;
      dbLatencyMs = Date.now() - start;
    } catch (err: any) {
      dbConnected = false;
      dbLatencyMs = Date.now() - start;
      dbError = 'Koneksi PostgreSQL gagal diverifikasi.';
      console.warn('[CommandSystemHealth] PostgreSQL ping failed:', err?.message || 'unknown');
    }
  } else {
    dbConnected = true;
    dbLatencyMs = 0;
  }

  const authStatus = await getAdminAuthStatus();
  const mediaStatus = getSupabaseStorageStatus();
  const incidents = adminStore.getSystemIncidents();
  const unresolvedCount = incidents.filter((i) => !i.resolved).length;
  const emailConfigured = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );

  const report: SystemHealthReport = {
    checkedAt: new Date().toISOString(),
    overallStatus: !dbConnected
      ? 'unavailable'
      : !authStatus.sessionSecretConfigured || unresolvedCount > 0
        ? 'degraded'
        : 'healthy',
    api: {
      status: 'operational',
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      environment: isServerlessRuntime() ? 'serverless' : 'node_server',
    },
    database: {
      provider: isPostgresConfigured ? 'postgresql' : 'local_json_fallback',
      configured: isPostgresConfigured,
      connected: dbConnected,
      latencyMs: dbLatencyMs,
      error: dbError,
    },
    services: {
      adminAuthConfigured: authStatus.configured,
      sessionSigningReady: authStatus.sessionSecretConfigured,
      emailSmtpConfigured: emailConfigured,
      mediaStorageProvider: mediaStatus.storageMode,
      paymentGatewayMode: artopayAdapter.isSandboxMode() ? 'sandbox' : 'production',
      paymentGatewayConfigured: Boolean(artopayAdapter.getMaskedKey()),
    },
    incidents,
    unresolvedIncidentsCount: unresolvedCount,
  };

  return res.json({ success: true, data: report });
});

app.post('/api/command/system-health/incidents/:id/resolve', requirePermission('settings.manage'), async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Super Admin';
  const resolved = adminStore.resolveSystemIncident(String(req.params.id || ''), actor);
  if (!resolved) {
    return res.status(404).json({ success: false, error: 'Insiden tidak ditemukan.' });
  }
  await adminStore.flushToStorage();
  return res.json({ success: true, data: resolved });
});

app.get('/api/command/users', requirePermission('users_roles.manage'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const staffUsers = adminStore.getStaffUsers();
  const ownerEmail = (process.env.ADMIN_EMAIL || getConfiguredAdminEmail() || 'admin@smarttech.id').toLowerCase();
  const ownerRecord = {
    id: 'OWNER-SUPER-ADMIN',
    name: 'Owner / Super Admin',
    email: ownerEmail,
    role: 'SUPER_ADMIN' as StaffRole,
    status: 'active' as const,
    department: 'Executive Board',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
    isPrimaryOwner: true,
  };
  return res.json({
    success: true,
    data: [ownerRecord, ...staffUsers],
  });
});

app.post('/api/command/users', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const { name, email, role, password, phone, department, status } = req.body || {};
  const normalizedRole = normalizeStaffRole(role);
  if (!normalizedRole) {
    return res.status(400).json({ success: false, error: 'Role staff tidak valid.' });
  }
  const emailStr = typeof email === 'string' ? email.trim() : '';
  if (!emailStr || !isValidEmail(emailStr)) {
    return res.status(400).json({ success: false, error: 'Format email staff tidak valid.' });
  }
  const actor = (req as any).adminUser?.email || 'Owner / Super Admin';
  const result = adminStore.createStaffUser(
    {
      name: typeof name === 'string' ? name : '',
      email: emailStr,
      role: normalizedRole,
      password: typeof password === 'string' ? password : '',
      phone: typeof phone === 'string' ? phone : undefined,
      department: typeof department === 'string' ? department : undefined,
      status: status === 'inactive' ? 'inactive' : 'active',
    },
    actor
  );
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  return res.status(201).json({ success: true, data: result.user });
});

app.put('/api/command/users/:id', requireSuperAdmin, async (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  if (id === 'OWNER-SUPER-ADMIN') {
    return res.status(403).json({
      success: false,
      error: 'Akun utama Owner / SUPER_ADMIN tidak dapat dimodifikasi atau diturunkan hak aksesnya.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const normalizedRole = req.body?.role !== undefined ? normalizeStaffRole(req.body.role) : undefined;
  if (req.body?.role !== undefined && !normalizedRole) {
    return res.status(400).json({ success: false, error: 'Role staff tidak valid.' });
  }
  const actor = (req as any).adminUser?.email || 'Owner / Super Admin';
  const result = adminStore.updateStaffUser(
    id,
    {
      name: typeof req.body?.name === 'string' ? req.body.name : undefined,
      role: normalizedRole || undefined,
      status: req.body?.status === 'inactive' || req.body?.status === 'active' ? req.body.status : undefined,
      phone: typeof req.body?.phone === 'string' ? req.body.phone : undefined,
      department: typeof req.body?.department === 'string' ? req.body.department : undefined,
      password: typeof req.body?.password === 'string' ? req.body.password : undefined,
    },
    actor
  );
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  return res.json({ success: true, data: result.user });
});

app.delete('/api/command/users/:id', requireSuperAdmin, async (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  if (id === 'OWNER-SUPER-ADMIN') {
    return res.status(403).json({
      success: false,
      error: 'Akun utama Owner / SUPER_ADMIN tidak dapat dihapus.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const actor = (req as any).adminUser?.email || 'Owner / Super Admin';
  const result = adminStore.deleteStaffUser(id, actor);
  if (!result.success) {
    return res.status(404).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  return res.json({ success: true, message: 'User internal berhasil dihapus.' });
});

app.get('/api/command/roles', requirePermission('users_roles.manage'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  return res.json({
    success: true,
    allPermissions: ALL_PERMISSIONS,
    roles: Array.from(VALID_STAFF_ROLES),
    data: adminStore.getRolePermissions(),
  });
});

app.put('/api/command/roles/:role', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const actor = (req as any).adminUser?.email || 'Owner / Super Admin';
  const result = adminStore.updateRolePermissions(
    String(req.params.role || ''),
    req.body?.permissions,
    actor
  );
  if (!result.success) {
    return res.status(result.error?.includes('SUPER_ADMIN') ? 403 : 400).json({
      success: false,
      error: result.error,
    });
  }
  await adminStore.flushToStorage();
  return res.json({ success: true, message: 'Izin role berhasil diperbarui.', data: result.data });
});

app.get('/api/command/audit-logs', requirePermission('audit_logs.view'), async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const rawSessions = Array.isArray((adminStore as any).data?.impersonationSessions)
    ? ((adminStore as any).data.impersonationSessions as any[])
    : [];
  const safeImpersonationHistory = rawSessions.map(({ tokenHash: _omit, ...safe }) => safe);
  return res.json({
    success: true,
    data: {
      activityLogs: adminStore.getActivityLogs(250),
      impersonationSessions: adminStore.getActiveImpersonationSessions().length,
      impersonationHistory: safeImpersonationHistory,
    },
  });
});

// ============================================================================
// 7. PUBLIC LEAD CAPTURE API (Hardened: Rate-Limited, Anti-Spam, Validated)
// ============================================================================

app.post('/api/leads', async (req: Request, res: Response) => {
  // 1. Rate limiting per IP
  const maxReqs = process.env.NODE_ENV === 'test' ? 40 : 12;
  const rate = checkPublicFormRateLimit(req, maxReqs, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      message: `Terlalu banyak permintaan dari jaringan Anda. Mohon tunggu ${rate.retryAfterSec} detik sebelum mencoba kembali.`,
    });
  }

  const body = req.body || {};

  // 2. Anti-spam honeypot check
  const honeypotTriggered = Boolean(
    (typeof body.website_url === 'string' && body.website_url.trim().length > 0) ||
    (typeof body.company_fax === 'string' && body.company_fax.trim().length > 0) ||
    (typeof body._hp === 'string' && body._hp.trim().length > 0)
  );
  if (honeypotTriggered) {
    return res.status(400).json({
      success: false,
      message: 'Permintaan tidak dapat diproses karena terdeteksi sebagai aktivitas otomatis.',
    });
  }

  // 3. Anti-bot minimum fill time check (when formLoadedAt is submitted by browser)
  if (typeof body.formLoadedAt === 'number' && body.formLoadedAt > 0) {
    const elapsedMs = Date.now() - body.formLoadedAt;
    if (elapsedMs >= 0 && elapsedMs < 1200) {
      return res.status(400).json({
        success: false,
        message: 'Pengiriman terlalu cepat. Mohon periksa kembali data Anda sebelum mengirim.',
      });
    }
  }

  const {
    name,
    company,
    industry,
    serviceInterest,
    requestType,
    description,
    whatsapp,
    email,
    phone,
    address,
    budget,
    timeline,
    followUpPreference,
    consent,
    communicationConsent,
    marketingConsent,
    leadSource,
    sourcePage,
    formType,
    interestSource,
    demoInterest,
    demoSlug,
    demoName,
    utm,
    landingPage,
    referrer,
    submissionId,
    formVersion,
    selectedPackage,
    selectedPackagePrice,
    selectedPlatform,
    serviceLine,
    serviceSubcategory,
    campaignQuota,
    advertisingBudget,
    additionalFeatures,
    enterpriseSystemNeeds,
    enterpriseIntegrations,
    referralCode,
    referralSource,
  } = body;

  // 4. Validate required Step 1 fields
  if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) {
    return res.status(400).json({
      success: false,
      field: 'name',
      message: 'Nama lengkap wajib diisi (2–120 karakter).',
    });
  }

  const isTwoStepV2 = formVersion === 'v2';

  if (isTwoStepV2) {
    if (!company || typeof company !== 'string' || company.trim().length < 2) {
      return res.status(400).json({
        success: false,
        field: 'company',
        message: 'Nama perusahaan atau bisnis wajib diisi.',
      });
    }
    if (!industry || typeof industry !== 'string' || !industry.trim()) {
      return res.status(400).json({
        success: false,
        field: 'industry',
        message: 'Bidang usaha wajib dipilih.',
      });
    }
    if (!serviceInterest || typeof serviceInterest !== 'string' || !serviceInterest.trim()) {
      return res.status(400).json({
        success: false,
        field: 'serviceInterest',
        message: 'Layanan yang diminati wajib dipilih.',
      });
    }
    if (!requestType || typeof requestType !== 'string' || !requestType.trim()) {
      return res.status(400).json({
        success: false,
        field: 'requestType',
        message: 'Jenis permintaan wajib dipilih.',
      });
    }
    if (!budget || typeof budget !== 'string' || !budget.trim()) {
      return res.status(400).json({
        success: false,
        field: 'budget',
        message: 'Estimasi anggaran wajib dipilih.',
      });
    }
    if (!timeline || typeof timeline !== 'string' || !timeline.trim()) {
      return res.status(400).json({
        success: false,
        field: 'timeline',
        message: 'Target pengerjaan wajib dipilih.',
      });
    }
    if (!followUpPreference || typeof followUpPreference !== 'string' || !followUpPreference.trim()) {
      return res.status(400).json({
        success: false,
        field: 'followUpPreference',
        message: 'Preferensi follow-up wajib dipilih.',
      });
    }
  }

  // 5. Validate Contact fields (WhatsApp/Phone & Email) without requiring fields absent from lighter source forms
  const cleanEmail = typeof email === 'string' ? email.trim() : '';
  if (isTwoStepV2 || cleanEmail.length > 0) {
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        field: 'email',
        message: 'Email aktif wajib diisi dengan format yang valid (contoh: nama@perusahaan.com).',
      });
    }
  }

  const noFollowUpYet = followUpPreference === 'Tidak ingin dihubungi dahulu, hanya meminta informasi';
  const { cleaned: cleanWA, digits: waDigits } = normalizePhoneInput(whatsapp || phone);
  const waRequired = isTwoStepV2 ? !noFollowUpYet : !cleanEmail;

  if (waRequired) {
    if (!cleanWA || waDigits.length < 8 || waDigits.length > 16) {
      return res.status(400).json({
        success: false,
        field: 'whatsapp',
        message: 'Nomor WhatsApp wajib diisi dengan format yang valid (8–15 digit angka).',
      });
    }
  } else if (cleanWA && (waDigits.length < 8 || waDigits.length > 16)) {
    return res.status(400).json({
      success: false,
      field: 'whatsapp',
      message: 'Format nomor WhatsApp tidak valid (gunakan 8–15 digit angka).',
    });
  }

  // 6. Validate explicit communication consent when consent is required on v2 or explicitly set to false
  const consentExplicitlyFalse = communicationConsent === false || (communicationConsent === undefined && consent === false);
  const hasCommConsent = communicationConsent === true || (communicationConsent === undefined && consent === true);
  if ((isTwoStepV2 && !hasCommConsent) || (!isTwoStepV2 && consentExplicitlyFalse)) {
    return res.status(400).json({
      success: false,
      field: 'communicationConsent',
      message: 'Mohon centang persetujuan komunikasi agar tim Smart Tech dapat menindaklanjuti permintaan Anda.',
    });
  }

  // 7. Anti-double-submission protection (submissionId + 60s duplicate window)
  const cleanSubmissionId = typeof submissionId === 'string' && submissionId.trim().length >= 8
    ? submissionId.trim().slice(0, 120)
    : undefined;

  await adminStore.syncFromPostgresIfStale();

  if (cleanSubmissionId) {
    const existingBySub = adminStore.findLeadBySubmissionId(cleanSubmissionId);
    if (existingBySub) {
      return res.status(200).json({
        success: true,
        message: 'Permintaan Anda telah kami terima sebelumnya. Tim Smart Tech sedang menindaklanjuti.',
        isDuplicateSubmission: true,
        data: {
          id: existingBySub.id,
          name: existingBySub.name,
          company: existingBySub.company,
          serviceInterest: existingBySub.serviceInterest,
          requestType: existingBySub.requestType,
          followUpPreference: existingBySub.followUpPreference,
          status: existingBySub.status,
          createdAt: existingBySub.createdAt,
        },
      });
    }
  }

  const existingLeads = adminStore.getAllLeads();
  const normalizedServiceInput = typeof serviceInterest === 'string' ? serviceInterest.trim().toLowerCase() : '';
  const normalizedReqTypeInput = typeof requestType === 'string' ? requestType.trim().toLowerCase() : '';
  const recentDuplicate = existingLeads.find(l => {
    const withinWindow = (Date.now() - new Date(l.createdAt).getTime()) < 60000;
    if (!withinWindow) return false;
    const sameName = l.name.toLowerCase() === name.trim().toLowerCase();
    const sameWA = Boolean(cleanWA && l.whatsapp === cleanWA);
    const sameEmail = Boolean(cleanEmail && l.email && l.email.toLowerCase() === cleanEmail.toLowerCase());
    const sameService = !normalizedServiceInput || (l.serviceInterest || '').toLowerCase() === normalizedServiceInput;
    const sameReq = !normalizedReqTypeInput || (l.requestType || '').toLowerCase() === normalizedReqTypeInput;
    return sameName && (cleanWA ? sameWA : sameEmail) && sameService && sameReq;
  });

  if (recentDuplicate) {
    return res.status(200).json({
      success: true,
      message: 'Permintaan Anda telah kami terima sebelumnya. Tim Smart Tech akan menindaklanjuti sesuai preferensi Anda.',
      isDuplicateSubmission: true,
      data: {
        id: recentDuplicate.id,
        name: recentDuplicate.name,
        company: recentDuplicate.company,
        serviceInterest: recentDuplicate.serviceInterest,
        requestType: recentDuplicate.requestType,
        followUpPreference: recentDuplicate.followUpPreference,
        status: recentDuplicate.status,
        createdAt: recentDuplicate.createdAt,
      },
    });
  }

  // 8. Sanitize Lead Source, Source Page, Form Type, Interest Source, and UTM parameters
  const resolvedSourcePage = sanitizeSourcePage(sourcePage || landingPage, req);
  const resolvedFormType = deriveLeadFormType({
    explicitFormType: formType,
    requestType,
    serviceLine,
    serviceInterest,
    leadSource,
    sourcePage: resolvedSourcePage,
  });
  const defaultSourceByFormType: Record<string, LeadSourceCategory> = {
    demo_request: 'Website Demo Request',
    private_demo_registration: 'Website Demo Registration',
    quote_request: 'Quote Request',
    contact: 'Contact Form',
    digital_marketing_seo: 'Digital Marketing & SEO',
    consultation: 'Consultation',
  };
  const resolvedSource = sanitizeLeadSource(
    leadSource || (demoInterest ? 'Demo Showcase' : defaultSourceByFormType[resolvedFormType] || 'Direct Traffic')
  );
  const resolvedInterest = typeof interestSource === 'string' && interestSource.trim()
    ? interestSource.trim().slice(0, 250)
    : (typeof demoInterest === 'string' && demoInterest.trim() ? demoInterest.trim().slice(0, 250) : '');

  const sanitizedUtm = utm && typeof utm === 'object' ? {
    utm_source: typeof utm.utm_source === 'string' ? utm.utm_source.trim().slice(0, 100) : undefined,
    utm_medium: typeof utm.utm_medium === 'string' ? utm.utm_medium.trim().slice(0, 100) : undefined,
    utm_campaign: typeof utm.utm_campaign === 'string' ? utm.utm_campaign.trim().slice(0, 120) : undefined,
    utm_content: typeof utm.utm_content === 'string' ? utm.utm_content.trim().slice(0, 120) : undefined,
    utm_term: typeof utm.utm_term === 'string' ? utm.utm_term.trim().slice(0, 120) : undefined,
  } : {};

  const cleanPackage =
    typeof selectedPackage === 'string' && selectedPackage.trim()
      ? selectedPackage.trim().slice(0, 80)
      : '';
  const cleanPackagePrice =
    typeof selectedPackagePrice === 'string' && selectedPackagePrice.trim()
      ? selectedPackagePrice.trim().slice(0, 60)
      : '';
  const cleanServiceLine =
    serviceLine === 'Website Development' ||
    serviceLine === 'Mobile Application Development' ||
    serviceLine === 'Digital Marketing'
      ? serviceLine
      : '';
  const cleanSelectedPlatform =
    selectedPlatform === 'Android' ||
    selectedPlatform === 'iOS' ||
    selectedPlatform === 'Android + iOS'
      ? selectedPlatform
      : '';
  const cleanSubcategory =
    typeof serviceSubcategory === 'string' && serviceSubcategory.trim()
      ? serviceSubcategory.trim().slice(0, 120)
      : '';
  const cleanCampaignQuota =
    typeof campaignQuota === 'string' && campaignQuota.trim()
      ? campaignQuota.trim().slice(0, 60)
      : '';
  const cleanAdBudget =
    typeof advertisingBudget === 'string' && advertisingBudget.trim()
      ? advertisingBudget.trim().slice(0, 100)
      : '';
  const cleanAddOns = Array.isArray(additionalFeatures)
    ? additionalFeatures
        .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        .map((f) => f.trim().slice(0, 120))
        .slice(0, 10)
    : [];
  const cleanEnterpriseNeeds =
    typeof enterpriseSystemNeeds === 'string' && enterpriseSystemNeeds.trim()
      ? enterpriseSystemNeeds.trim().slice(0, 500)
      : '';
  const cleanEnterpriseIntegrations =
    typeof enterpriseIntegrations === 'string' && enterpriseIntegrations.trim()
      ? enterpriseIntegrations.trim().slice(0, 500)
      : '';

  const packageSummaryLabel = cleanPackage
    ? `${cleanServiceLine ? `[${cleanServiceLine}] ` : ''}Paket ${cleanPackage}${cleanSelectedPlatform ? ` (${cleanSelectedPlatform})` : ''}${cleanPackagePrice ? ` — ${cleanPackagePrice}` : ''}`
    : cleanServiceLine
      ? `[${cleanServiceLine}]${cleanSubcategory ? ` ${cleanSubcategory}` : ''}`
      : '';

  const finalInterestSource =
    resolvedInterest || packageSummaryLabel || '';

  const descriptionParts: string[] = [];
  if (typeof description === 'string' && description.trim()) {
    descriptionParts.push(description.trim());
  }
  if (cleanServiceLine) {
    descriptionParts.push(`Kategori Layanan: ${cleanServiceLine}${cleanSubcategory ? ` — ${cleanSubcategory}` : ''}`);
  }
  if (packageSummaryLabel) {
    descriptionParts.push(`Paket Dipilih: ${packageSummaryLabel}`);
  }
  if (cleanSelectedPlatform) {
    descriptionParts.push(`Platform Aplikasi: ${cleanSelectedPlatform}`);
  }
  if (cleanCampaignQuota) {
    descriptionParts.push(`Kapasitas Campaign: ${cleanCampaignQuota}`);
  }
  if (cleanAdBudget) {
    descriptionParts.push(`Estimasi Advertising Budget (Terpisah dari Management Fee): ${cleanAdBudget}`);
  }
  if (cleanAddOns.length > 0) {
    descriptionParts.push(`Fitur Tambahan: ${cleanAddOns.join(', ')}`);
  }
  if (cleanEnterpriseNeeds) {
    descriptionParts.push(`Kebutuhan Sistem Enterprise: ${cleanEnterpriseNeeds}`);
  }
  if (cleanEnterpriseIntegrations) {
    descriptionParts.push(`Jenis Integrasi Enterprise: ${cleanEnterpriseIntegrations}`);
  }

  const initialNotes = [];
  if (finalInterestSource) {
    initialNotes.push({
      id: `NOTE-${Date.now()}`,
      date: new Date().toISOString(),
      author: 'Website Lead Form',
      type: 'Catatan' as const,
      content: `Referensi Minat: ${finalInterestSource}`,
    });
  }
  if (
    cleanServiceLine ||
    cleanPackage ||
    cleanSelectedPlatform ||
    cleanCampaignQuota ||
    cleanAdBudget ||
    cleanAddOns.length > 0 ||
    cleanEnterpriseNeeds ||
    cleanEnterpriseIntegrations
  ) {
    const scopeLines = [
      cleanServiceLine ? `Kategori: ${cleanServiceLine}` : '',
      cleanSubcategory ? `Subkategori: ${cleanSubcategory}` : '',
      packageSummaryLabel ? `Paket: ${packageSummaryLabel}` : '',
      cleanSelectedPlatform ? `Platform: ${cleanSelectedPlatform}` : '',
      cleanCampaignQuota ? `Jumlah Campaign: ${cleanCampaignQuota}` : '',
      cleanAdBudget ? `Advertising Budget (Terpisah): ${cleanAdBudget}` : '',
      cleanAddOns.length > 0 ? `Fitur Tambahan: ${cleanAddOns.join(', ')}` : '',
      cleanEnterpriseNeeds ? `Kebutuhan Sistem: ${cleanEnterpriseNeeds}` : '',
      cleanEnterpriseIntegrations ? `Integrasi: ${cleanEnterpriseIntegrations}` : '',
    ].filter(Boolean);
    initialNotes.push({
      id: `NOTE-${Date.now() + 1}`,
      date: new Date().toISOString(),
      author: 'Website Lead Form',
      type: 'Catatan' as const,
      content: scopeLines.join(' | '),
    });
  }

  const cleanDemoSlug =
    typeof demoSlug === 'string' && demoSlug.trim()
      ? demoSlug.trim().toLowerCase().slice(0, 80)
      : undefined;
  const canonicalDemoCategory = cleanDemoSlug ? getDemoCategoryForSlug(cleanDemoSlug) : undefined;
  const rawDemoName =
    typeof demoName === 'string' && demoName.trim()
      ? demoName.trim().slice(0, 120)
      : undefined;
  const cleanDemoName = cleanDemoSlug
    ? canonicalDemoCategory
      ? rawDemoName && rawDemoName.toLowerCase() !== cleanDemoSlug
        ? rawDemoName
        : canonicalDemoCategory.labelId
      : undefined
    : rawDemoName;

  const nowIso = new Date().toISOString();
  const lead = adminStore.createLead({
    name: name.trim(),
    company: typeof company === 'string' ? company.trim().slice(0, 200) : '',
    industry: typeof industry === 'string' ? industry.trim().slice(0, 120) : '',
    serviceInterest: typeof serviceInterest === 'string' ? serviceInterest.trim().slice(0, 120) : '',
    requestType: typeof requestType === 'string' ? requestType.trim().slice(0, 80) : 'Konsultasi Proyek',
    description: descriptionParts.join('\n').slice(0, 2500),
    whatsapp: cleanWA,
    email: cleanEmail,
    phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : '',
    address: typeof address === 'string' ? address.trim().slice(0, 300) : '',
    budget: typeof budget === 'string' ? budget.trim().slice(0, 80) : '',
    timeline: typeof timeline === 'string' ? timeline.trim().slice(0, 80) : '',
    followUpPreference: typeof followUpPreference === 'string' ? followUpPreference.trim().slice(0, 120) : 'WhatsApp',
    source: resolvedSource,
    sourcePage: resolvedSourcePage,
    formType: resolvedFormType,
    interestSource: finalInterestSource,
    demoSlug: cleanDemoSlug,
    demoName: cleanDemoName,
    utm: sanitizedUtm,
    landingPage: typeof landingPage === 'string' && landingPage.trim() ? landingPage.trim().slice(0, 300) : resolvedSourcePage,
    referrer: typeof referrer === 'string' ? referrer.trim().slice(0, 300) : '',
    status: 'New Lead',
    consentGiven: hasCommConsent || !consentExplicitlyFalse,
    communicationConsent: hasCommConsent || !consentExplicitlyFalse,
    communicationConsentAt: nowIso,
    marketingConsent: marketingConsent === true,
    marketingConsentAt: marketingConsent === true ? nowIso : undefined,
    submissionId: cleanSubmissionId,
    referralCode: typeof referralCode === 'string' && referralCode.trim() ? referralCode.trim().slice(0, 32) : undefined,
    referralSource:
      referralSource === 'manual_input' || referralSource === 'referral_link' || referralSource === 'admin_assigned'
        ? referralSource
        : undefined,
    notes: initialNotes,
  }, 'Website Lead Form');

  // 9. Send automatic confirmation email to customer (when email provided)
  let confirmationEmailStatus: string = 'skipped';
  if (lead.email) {
    const emailTemplate = buildCustomerConfirmationEmail(lead);
    const dispatchRes = await sendEmailNotification({
      to: lead.email,
      subject: emailTemplate.subject,
      text: emailTemplate.text,
      html: emailTemplate.html,
    });
    confirmationEmailStatus = dispatchRes.status;
    adminStore.addLeadFollowUp(
      lead.id,
      createFollowUpRecord({
        channel: 'ConfirmationEmail',
        author: 'Smart Tech System',
        recipient: lead.email,
        subject: emailTemplate.subject,
        message: emailTemplate.text,
        status: dispatchRes.status,
        provider: dispatchRes.provider,
        error: dispatchRes.error,
      }),
      false
    );
  }

  // Ensure durable PostgreSQL flush before replying (serverless-safe)
  await adminStore.flushToStorage();

  // 10. Privacy-safe public response (never return internal admin fields or sensitive data)
  res.status(201).json({
    success: true,
    message: 'Terima kasih! Permintaan Anda telah kami terima. Tim Smart Tech akan menindaklanjuti sesuai preferensi komunikasi Anda.',
    data: {
      id: lead.id,
      name: lead.name,
      company: lead.company,
      serviceInterest: lead.serviceInterest,
      requestType: lead.requestType,
      followUpPreference: lead.followUpPreference,
      status: lead.status,
      referralCode: lead.referralCode,
      confirmationEmailStatus,
      createdAt: lead.createdAt,
    },
  });
});

app.post('/api/inquiry', async (req: Request, res: Response) => {
  const maxReqs = process.env.NODE_ENV === 'test' ? 40 : 12;
  const rate = checkPublicFormRateLimit(req, maxReqs, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({ success: false, message: 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.' });
  }

  const {
    name,
    email,
    phone,
    whatsapp,
    category,
    industry,
    budget,
    message,
    company,
    address,
    leadSource,
    sourcePage,
    formType,
    referralCode,
    referralSource,
    website_url,
    _hp,
  } = req.body || {};
  if ((website_url && String(website_url).trim()) || (_hp && String(_hp).trim())) {
    return res.status(400).json({ success: false, message: 'Permintaan tidak valid.' });
  }

  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
    return res.status(400).json({ success: false, message: 'Nama lengkap wajib diisi (2–120 karakter).' });
  }

  const cleanEmail = typeof email === 'string' ? email.trim() : '';
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    return res.status(400).json({ success: false, message: 'Format email tidak valid.' });
  }

  const { cleaned: cleanPhone, digits: phoneDigits } = normalizePhoneInput(whatsapp || phone);
  if (!cleanPhone && !cleanEmail) {
    return res.status(400).json({ success: false, message: 'Minimal satu kontak (WhatsApp/telepon atau email) wajib diisi.' });
  }
  if (cleanPhone && (phoneDigits.length < 8 || phoneDigits.length > 16)) {
    return res.status(400).json({ success: false, message: 'Format nomor WhatsApp/telepon tidak valid (8–15 digit angka).' });
  }

  const categoryNames: Record<string, string> = {
    'website': 'Website Company Profile',
    'ecommerce': 'E-commerce Website',
    'webapp': 'Custom Website / Web Application',
    'marketplace': 'Custom Website / Web Application',
    'ai-integration': 'Sistem Informasi / Dashboard',
    'digital-marketing': 'Digital Marketing',
    'seo': 'SEO Optimization',
    'maintenance': 'Website Redesign',
  };

  const categoryName = categoryNames[category] || (typeof category === 'string' && category.trim() ? category.trim().slice(0, 120) : 'Custom Website / Web Application');
  const resolvedSourcePage = sanitizeSourcePage(sourcePage, req);
  const resolvedFormType = deriveLeadFormType({
    explicitFormType: formType,
    serviceInterest: categoryName,
    leadSource: leadSource || 'Contact Form',
    sourcePage: resolvedSourcePage,
  });
  const resolvedSource = sanitizeLeadSource(leadSource || (resolvedFormType === 'contact' ? 'Contact Form' : 'Consultation'));

  await adminStore.syncFromPostgresIfStale();

  // Deduplication within 60s window
  const existingDuplicate = adminStore.getAllLeads().find((l) => {
    const withinWindow = Date.now() - new Date(l.createdAt).getTime() < 60000;
    if (!withinWindow) return false;
    const sameName = l.name.toLowerCase() === cleanName.toLowerCase();
    const sameContact = (cleanPhone && l.whatsapp === cleanPhone) || (cleanEmail && l.email?.toLowerCase() === cleanEmail.toLowerCase());
    return sameName && Boolean(sameContact);
  });

  if (existingDuplicate) {
    return res.status(200).json({
      success: true,
      isDuplicateSubmission: true,
      message: 'Permintaan Anda sudah tercatat sebelumnya. Tim Smart Tech akan segera menghubungi Anda.',
      data: {
        id: existingDuplicate.consultationId || existingDuplicate.id,
        leadId: existingDuplicate.id,
        status: existingDuplicate.status,
        createdAt: existingDuplicate.createdAt,
      },
    });
  }

  // 1. Sync ke CRM Leads
  const lead = adminStore.createLead({
    name: cleanName,
    company: typeof company === 'string' ? company.trim().slice(0, 200) : '',
    industry: typeof industry === 'string' ? industry.trim().slice(0, 120) : '',
    serviceInterest: categoryName,
    requestType: resolvedFormType === 'contact' ? 'Pertanyaan / Kontak' : 'Konsultasi Proyek',
    description: typeof message === 'string' ? message.trim().slice(0, 2500) : '',
    email: cleanEmail,
    whatsapp: cleanPhone,
    phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : cleanPhone,
    address: typeof address === 'string' ? address.trim().slice(0, 300) : '',
    budget: typeof budget === 'string' ? budget.trim().slice(0, 80) : 'Belum menentukan',
    source: resolvedSource,
    sourcePage: resolvedSourcePage,
    formType: resolvedFormType,
    landingPage: resolvedSourcePage,
    status: 'New Lead',
    referralCode: typeof referralCode === 'string' && referralCode.trim() ? referralCode.trim().slice(0, 32) : undefined,
    referralSource:
      referralSource === 'manual_input' || referralSource === 'referral_link' || referralSource === 'admin_assigned'
        ? referralSource
        : undefined,
    consentGiven: true,
    communicationConsent: true,
  }, 'Website Visitor');

  // 2. Persist in AdminStore Consultation
  const consultation = adminStore.createConsultation({
    leadId: lead.id,
    marketingId: lead.marketingId,
    referralCode: lead.referralCode,
    referralSource: lead.referralSource,
    referralAttributedAt: lead.referralAttributedAt,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone || '-',
    company: (typeof company === 'string' ? company.trim() : '') || (typeof address === 'string' ? address.trim() : ''),
    category: typeof category === 'string' ? category : 'general',
    categoryName,
    budget: typeof budget === 'string' && budget.trim() ? budget.trim() : 'Fleksibel',
    budgetRange: typeof budget === 'string' && budget.trim() ? `Rp ${budget.trim()} Juta` : 'Fleksibel',
    message: typeof message === 'string' && message.trim() ? message.trim() : '-',
    priority: typeof budget === 'string' && (budget.includes('30') || budget.includes('50')) ? 'Tinggi' : 'Sedang',
    status: 'Baru Masuk',
  }, 'Website Visitor');

  adminStore.updateLead(lead.id, { consultationId: consultation.id }, 'System');
  await adminStore.flushToStorage();

  res.status(201).json({
    success: true,
    message: 'Permintaan konsultasi berhasil diterima! Tim Smart Tech akan menindaklanjuti dalam 1x24 jam kerja.',
    data: {
      id: consultation.id,
      leadId: lead.id,
      status: consultation.status,
      createdAt: consultation.createdAt,
    },
  });
});

// ============================================================================
// 7.4 PRIVATE DEMO ACCESS GATE & CODE REDEMPTION ENDPOINTS (Server-Verified)
// ============================================================================
const PENDING_APPROVAL_PUBLIC_MESSAGE =
  'Your demo access request has been successfully submitted.\n\nOur team will review your request. Once approved, your demo access code will be provided through WhatsApp.';

const AWAITING_REDEMPTION_PUBLIC_MESSAGE =
  'Pengajuan akses demo Anda telah disetujui oleh Smart Tech Digital Indonesia. Masukkan kode akses khusus yang dikirimkan melalui WhatsApp untuk mulai menggunakan demo.';

// Prevent any browser/proxy caching of private demo authorization responses
app.use('/api/demo-access', (_req: Request, res: Response, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  next();
});

app.get('/api/demo-access/resolve/:slug', async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const demo = adminStore.resolveDemoBySlug(slug);
    if (!demo) {
      return res.status(404).json({
        success: false,
        error: 'Demo tidak ditemukan.',
      });
    }

    const { token: adminToken } = extractAdminSessionToken(req);
    const adminCheck = adminToken ? await verifyAdminSessionToken(adminToken).catch(() => null) : null;
    const isAdmin = Boolean(adminCheck?.valid && adminCheck.session);

    if (!demo.active && !isAdmin) {
      return res.status(403).json({
        success: false,
        inactive: true,
        error: 'Demo ini sedang tidak aktif. Silakan hubungi tim Smart Tech Digital Indonesia.',
      });
    }

    return res.json({
      success: true,
      data: serializePublicDemoPreview(demo),
    });
  } catch (err: any) {
    console.error('[DemoAccessAPI /resolve] Error:', err?.message || err);
    return res.status(503).json({
      success: false,
      errorCode: 'server_error',
      error: 'Gagal memuat informasi demo. Silakan coba lagi.',
    });
  }
});

app.get('/api/demo-access/verify', async (req: Request, res: Response) => {
  try {
    const slug = String(req.query.slug || '').trim();
    if (!slug) {
      return res.status(400).json({
        success: false,
        granted: false,
        error: 'Parameter slug demo diperlukan.',
      });
    }

    const demo = adminStore.resolveDemoBySlug(slug);
    if (!demo) {
      return res.status(404).json({
        success: false,
        granted: false,
        error: 'Demo tidak ditemukan.',
      });
    }

    // STRICT RULE: Neither Admin Dashboard sessions (st_admin_session) nor Sales Generator sessions
    // (st_demo_gen_session) may EVER bypass Private Demo Access or automatically unlock demos.
    // Every visitor must hold a valid, server-verified customer demo session created ONLY via /api/demo-access/redeem.

    if (!demo.active) {
      return res.status(403).json({
        success: false,
        granted: false,
        inactive: true,
        error: 'Demo ini sedang tidak aktif.',
      });
    }

    // 2. Server-verified signed Demo Access session cookie checked via fast indexed single-row PG lookup.
    // Security: NEVER accept approval status, access codes, or tokens from URL query parameters.
    const rawDemoToken = extractDemoAccessToken(req);
    const tokenStatus = verifyDemoAccessTokenWithStatus(rawDemoToken);

    // If the signed token itself has expired (e.g. 6-hour Quick Demo timer elapsed), strictly deny access
    // and return accessState: 'Expired' so the customer is directed to the Request Demo form.
    if (tokenStatus.status === 'expired' && tokenStatus.payload) {
      const expiredGrantRef = getGrantRefForSlug(tokenStatus.payload, demo.slug);
      if (expiredGrantRef) {
        const dbCheck = await adminStore
          .verifyDemoGrantAccessFast({
            requestId: expiredGrantRef.requestId,
            canonicalSlug: demo.slug,
            expectedSessionId: expiredGrantRef.sessionId || tokenStatus.payload.sid,
            expectedLeadId: tokenStatus.payload.leadId,
          })
          .catch(() => null);
        const reg = dbCheck?.registration;
        const isQuickDemo = Boolean(
          reg?.demoDurationHours === QUICK_DEMO_ACCESS_DURATION_HOURS
        );
        return res.json({
          success: true,
          granted: false,
          accessState: 'Expired',
          approvalStatus: 'Approved',
          accessStatus: 'Expired',
          codeStatus: dbCheck?.codeStatus || 'Redeemed',
          expiredInfo: {
            requestId: reg?.id || expiredGrantRef.requestId,
            demoName: demo.name,
            demoSlug: demo.slug,
            grantedAt:
              reg?.demoAccessStartedAt ||
              reg?.grantedAt ||
              new Date(tokenStatus.payload.iat).toISOString(),
            expiresAt:
              reg?.expiresAt ||
              (typeof expiredGrantRef.expiresAtMs === 'number'
                ? new Date(expiredGrantRef.expiresAtMs).toISOString()
                : new Date(tokenStatus.payload.exp).toISOString()),
            durationHours: isQuickDemo
              ? QUICK_DEMO_ACCESS_DURATION_HOURS
              : reg?.demoDurationHours || DEMO_ACCESS_DURATION_HOURS,
            fullName: reg?.fullName,
            businessName: reg?.businessName,
          },
          demo: serializePublicDemoPreview(demo),
        });
      }
    }

    const demoSession = tokenStatus.status === 'valid' ? tokenStatus.payload : null;
    const grantRef = getGrantRefForSlug(demoSession, demo.slug);

    if (demoSession && grantRef) {
      // Strict per-grant expiration check (handles mixed sessions where one category grant expired earlier than token exp)
      if (
        grantRef.accessPath === 'GENERATED' &&
        typeof grantRef.expiresAtMs === 'number' &&
        Date.now() >= grantRef.expiresAtMs
      ) {
        const dbCheck = await adminStore
          .verifyDemoGrantAccessFast({
            requestId: grantRef.requestId,
            canonicalSlug: demo.slug,
            expectedSessionId: grantRef.sessionId || demoSession.sid,
            expectedLeadId: demoSession.leadId,
          })
          .catch(() => null);
        const reg = dbCheck?.registration;
        return res.json({
          success: true,
          granted: false,
          accessState: 'Expired',
          approvalStatus: 'Approved',
          accessStatus: 'Expired',
          codeStatus: dbCheck?.codeStatus || 'Redeemed',
          expiredInfo: {
            requestId: reg?.id || grantRef.requestId,
            demoName: demo.name,
            demoSlug: demo.slug,
            grantedAt:
              reg?.demoAccessStartedAt ||
              reg?.grantedAt ||
              new Date(demoSession.iat).toISOString(),
            expiresAt: reg?.expiresAt || new Date(grantRef.expiresAtMs).toISOString(),
            durationHours: reg?.demoDurationHours || QUICK_DEMO_ACCESS_DURATION_HOURS,
            fullName: reg?.fullName,
            businessName: reg?.businessName,
          },
          demo: serializePublicDemoPreview(demo),
        });
      }

      const check = await adminStore.verifyDemoGrantAccessFast({
        requestId: grantRef.requestId,
        canonicalSlug: demo.slug,
        expectedSessionId: grantRef.sessionId || demoSession.sid,
        expectedLeadId: demoSession.leadId,
      });

      if (check.tenantMismatch) {
        adminStore.recordDemoAccessAuditLog({
          accessPath: 'SESSION',
          leadId: demoSession.leadId,
          requestId: grantRef.requestId,
          demoId: demo.id,
          demoSlug: demo.slug,
          verificationStatus: 'DENIED',
          reason: 'tenant_mismatch',
          sessionId: grantRef.sessionId || demoSession.sid,
        });
        return res.status(403).json({
          success: false,
          granted: false,
          accessState: 'Revoked',
          error: 'Sesi demo tidak cocok dengan identitas atau demo yang diizinkan.',
        });
      }

      if (check.allowed && check.registration) {
        const updatedGrant =
          adminStore.recordDemoGrantVisitFast(
            check.registration.id,
            grantRef.sessionId || demoSession.sid
          ) || check.registration;
        const liveEval = adminStore.evaluateDemoGrantStatus(updatedGrant);
        const isQuickDemo = Boolean(
          grantRef.accessPath === 'GENERATED' ||
            updatedGrant.demoDurationHours === QUICK_DEMO_ACCESS_DURATION_HOURS
        );
        const durationHours =
          updatedGrant.demoDurationHours ||
          (isQuickDemo ? QUICK_DEMO_ACCESS_DURATION_HOURS : DEMO_ACCESS_DURATION_HOURS);
        const authoritativeExpiresAt = check.session?.expiresAt || liveEval.expiresAt;
        const authoritativeRemainingMs = Math.min(
          liveEval.remainingMs,
          check.remainingMs
        );
        return res.json({
          success: true,
          granted: true,
          mode: 'registered',
          approvalStatus: liveEval.approvalStatus,
          codeStatus: liveEval.codeStatus,
          demo: serializePublicDemoPreview(demo),
          serverTimeUtc: new Date().toISOString(),
          leadId: updatedGrant.leadId,
          registrationId: updatedGrant.id,
          expiresAt: authoritativeExpiresAt ? Date.parse(authoritativeExpiresAt) : undefined,
          approvedMessage: isQuickDemo
            ? `Akses presentasi global aktif (termasuk ${demo.name}) hingga batas masa berlaku kode 3 jam.`
            : 'Akses demo aktif. Masa penggunaan demo berlaku selama maksimal 7 × 24 jam sejak kode akses diaktifkan.',
          grant: {
            requestId: updatedGrant.id,
            sessionId: updatedGrant.activeSessionId,
            approvalStatus: liveEval.approvalStatus,
            codeStatus: liveEval.codeStatus,
            approvedAt: updatedGrant.approvedAt,
            codeRedeemedAt: updatedGrant.codeRedeemedAt,
            demoAccessStartedAt: updatedGrant.demoAccessStartedAt || liveEval.grantedAt,
            grantedAt: liveEval.grantedAt,
            expiresAt: authoritativeExpiresAt,
            remainingMs: authoritativeRemainingMs,
            accessStatus: liveEval.accessStatus,
            durationHours,
            totalAccessCount: updatedGrant.totalAccessCount,
            lastAccessedAt: updatedGrant.lastAccessedAt,
          },
        });
      }

      if (check.accessStatus === 'Awaiting Redemption' && check.registration) {
        return res.json({
          success: true,
          granted: false,
          accessState: 'Awaiting Redemption',
          approvalStatus: 'Approved',
          accessStatus: 'Awaiting Redemption',
          codeStatus: check.codeStatus,
          requestInfo: {
            requestId: check.registration.id,
            demoName: check.registration.demoName,
            demoSlug: check.registration.demoSlug,
            approvalStatus: 'Approved',
            accessStatus: 'Awaiting Redemption',
            codeStatus: check.codeStatus,
            codeIssuedAt: check.registration.codeIssuedAt,
            codeExpiresAt: check.registration.codeExpiresAt,
            submittedAt: check.registration.registeredAt,
            approvedAt: check.registration.approvedAt,
            fullName: check.registration.fullName,
            businessName: check.registration.businessName,
            customerNotificationMessage: AWAITING_REDEMPTION_PUBLIC_MESSAGE,
            customerNotificationStatus:
              check.registration.customerNotification?.status || 'recorded_in_system',
          },
          demo: serializePublicDemoPreview(demo),
        });
      }

      if (
        (check.approvalStatus === 'Pending Approval' || check.approvalStatus === 'Under Review') &&
        check.registration
      ) {
        return res.json({
          success: true,
          granted: false,
          accessState: check.approvalStatus,
          approvalStatus: check.approvalStatus,
          accessStatus: 'Not Granted',
          codeStatus: check.codeStatus,
          requestInfo: {
            requestId: check.registration.id,
            demoName: check.registration.demoName,
            demoSlug: check.registration.demoSlug,
            approvalStatus: check.approvalStatus,
            accessStatus: 'Not Granted',
            codeStatus: check.codeStatus,
            submittedAt: check.registration.registeredAt,
            fullName: check.registration.fullName,
            businessName: check.registration.businessName,
            customerNotificationMessage: PENDING_APPROVAL_PUBLIC_MESSAGE,
            customerNotificationStatus:
              check.registration.customerNotification?.status || 'recorded_in_system',
          },
          demo: serializePublicDemoPreview(demo),
        });
      }

      if (check.approvalStatus === 'Rejected' && check.registration) {
        return res.json({
          success: true,
          granted: false,
          accessState: 'Rejected',
          approvalStatus: 'Rejected',
          accessStatus: 'Not Granted',
          codeStatus: check.codeStatus,
          requestInfo: {
            requestId: check.registration.id,
            demoName: check.registration.demoName,
            demoSlug: check.registration.demoSlug,
            approvalStatus: 'Rejected',
            accessStatus: 'Not Granted',
            codeStatus: check.codeStatus,
            submittedAt: check.registration.registeredAt,
            rejectedAt: check.registration.rejectedAt,
            rejectionReason: check.registration.rejectionReason,
            fullName: check.registration.fullName,
            businessName: check.registration.businessName,
            customerNotificationMessage:
              'Terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo Anda belum dapat kami setujui. Silakan hubungi tim kami jika ingin mendapatkan informasi lebih lanjut.',
            customerNotificationStatus:
              check.registration.customerNotification?.status || 'recorded_in_system',
          },
          demo: serializePublicDemoPreview(demo),
        });
      }

      if (check.accessStatus === 'Expired' && check.registration) {
        const isQuickDemo = Boolean(
          check.registration.demoDurationHours === QUICK_DEMO_ACCESS_DURATION_HOURS
        );
        return res.json({
          success: true,
          granted: false,
          accessState: 'Expired',
          approvalStatus: 'Approved',
          accessStatus: 'Expired',
          codeStatus: check.codeStatus,
          expiredInfo: {
            requestId: check.registration.id,
            demoName: demo.name,
            demoSlug: demo.slug,
            grantedAt: check.registration.demoAccessStartedAt || check.registration.grantedAt,
            expiresAt: check.session?.expiresAt || check.registration.expiresAt,
            durationHours: isQuickDemo
              ? QUICK_DEMO_ACCESS_DURATION_HOURS
              : check.registration.demoDurationHours || DEMO_ACCESS_DURATION_HOURS,
            fullName: check.registration.fullName,
            businessName: check.registration.businessName,
          },
          demo: serializePublicDemoPreview(demo),
        });
      }

      if (check.accessStatus === 'Revoked' && check.registration) {
        return res.json({
          success: true,
          granted: false,
          accessState: 'Revoked',
          approvalStatus: 'Approved',
          accessStatus: 'Revoked',
          codeStatus: check.codeStatus,
          expiredInfo: {
            requestId: check.registration.id,
            demoName: demo.name,
            demoSlug: demo.slug,
            grantedAt: check.registration.demoAccessStartedAt || check.registration.grantedAt,
            expiresAt: check.session?.expiresAt || check.registration.expiresAt,
            durationHours: check.registration.demoDurationHours || DEMO_ACCESS_DURATION_HOURS,
            fullName: check.registration.fullName,
            businessName: check.registration.businessName,
          },
          demo: serializePublicDemoPreview(demo),
        });
      }
    }

    return res.json({
      success: true,
      granted: false,
      accessState: 'Unregistered',
      demo: serializePublicDemoPreview(demo),
    });
  } catch (err: any) {
    console.error('[DemoAccessAPI /verify] Error:', err?.message || err);
    return res.status(503).json({
      success: false,
      granted: false,
      errorCode: 'server_error',
      error: 'Terjadi gangguan pada server saat memverifikasi akses demo. Silakan coba lagi.',
    });
  }
});

// Centralized Private Demo Access Session Middleware (enforces valid session, tenant isolation, expiry & revocation)
async function requireDemoAccessSession(req: Request, res: Response, next: NextFunction): Promise<any> {
  try {
    const slug = String(req.params.slug || req.query.slug || '').trim();
    const demo = adminStore.resolveDemoBySlug(slug);
    if (!demo) {
      return res.status(404).json({ success: false, error: 'Demo tidak ditemukan.' });
    }

    // STRICT RULE: Neither Admin Dashboard sessions (st_admin_session) nor Sales Generator sessions
    // (st_demo_gen_session) may bypass Private Demo content authorization. Only a redeemed customer session is valid.

    if (!demo.active) {
      return res.status(403).json({
        success: false,
        accessState: 'Inactive',
        error: 'Demo ini sedang tidak aktif.',
      });
    }

    const rawDemoToken = extractDemoAccessToken(req);
    const tokenStatus = verifyDemoAccessTokenWithStatus(rawDemoToken);

    if (tokenStatus.status === 'expired' && tokenStatus.payload) {
      adminStore.recordDemoAccessAuditLog({
        accessPath: 'SESSION',
        leadId: tokenStatus.payload.leadId,
        requestId: tokenStatus.payload.registrationId,
        demoId: demo.id,
        demoSlug: demo.slug,
        verificationStatus: 'EXPIRED',
        reason: 'token_expired',
        sessionId: tokenStatus.payload.sid,
      });
      return res.status(401).json({
        success: false,
        accessState: 'Expired',
        error: 'Masa akses demo Anda telah berakhir. Silakan ajukan Request Demo untuk melanjutkan.',
      });
    }

    const demoSession = tokenStatus.status === 'valid' ? tokenStatus.payload : null;
    const grantRef = getGrantRefForSlug(demoSession, demo.slug);

    if (!demoSession || !grantRef) {
      adminStore.recordDemoAccessAuditLog({
        accessPath: 'SESSION',
        leadId: demoSession?.leadId,
        requestId: demoSession?.registrationId,
        demoId: demo.id,
        demoSlug: demo.slug,
        verificationStatus: 'DENIED',
        reason: demoSession ? 'wrong_demo_or_cross_tenant' : 'unauthenticated',
        sessionId: demoSession?.sid,
      });
      return res.status(401).json({
        success: false,
        accessState: 'Unregistered',
        error: 'Demo ini bersifat privat. Silakan masukkan kode akses demo yang sah untuk kategori ini.',
      });
    }

    if (
      grantRef.accessPath === 'GENERATED' &&
      typeof grantRef.expiresAtMs === 'number' &&
      Date.now() >= grantRef.expiresAtMs
    ) {
      adminStore.recordDemoAccessAuditLog({
        accessPath: 'SESSION',
        leadId: demoSession.leadId,
        requestId: grantRef.requestId,
        demoId: demo.id,
        demoSlug: demo.slug,
        verificationStatus: 'EXPIRED',
        reason: 'grant_expired',
        sessionId: grantRef.sessionId || demoSession.sid,
      });
      return res.status(401).json({
        success: false,
        accessState: 'Expired',
        error: 'Masa akses presentasi demo 3 jam Anda telah berakhir. Silakan hubungi tim kami atau ajukan Request Demo.',
      });
    }

    // Strict tenant isolation: reject if query/body tries to spoof another customer's requestId or leadId
    const requestedReqId = typeof req.query.requestId === 'string' ? req.query.requestId.trim() : '';
    const requestedLeadId = typeof req.query.leadId === 'string' ? req.query.leadId.trim() : '';
    if (
      (requestedReqId && requestedReqId !== grantRef.requestId) ||
      (requestedLeadId && requestedLeadId !== demoSession.leadId)
    ) {
      adminStore.recordDemoAccessAuditLog({
        accessPath: 'SESSION',
        leadId: demoSession.leadId,
        requestId: grantRef.requestId,
        demoId: demo.id,
        demoSlug: demo.slug,
        verificationStatus: 'DENIED',
        reason: 'cross_tenant_param_tampering',
        sessionId: grantRef.sessionId || demoSession.sid,
      });
      return res.status(403).json({
        success: false,
        accessState: 'Revoked',
        error: 'Akses ditolak. Sesi Anda hanya berlaku untuk demo milik Anda sendiri.',
      });
    }

    const check = await adminStore.verifyDemoGrantAccessFast({
      requestId: grantRef.requestId,
      canonicalSlug: demo.slug,
      expectedSessionId: grantRef.sessionId || demoSession.sid,
      expectedLeadId: demoSession.leadId,
    });

    if (!check.allowed || !check.registration) {
      const isPending =
        check.approvalStatus === 'Pending Approval' || check.approvalStatus === 'Under Review';
      const isRejected = check.approvalStatus === 'Rejected';
      const isAwaiting = check.accessStatus === 'Awaiting Redemption';
      const isQuickDemoExpired =
        check.accessStatus === 'Expired' &&
        (grantRef.accessPath === 'GENERATED' ||
          check.registration?.demoDurationHours === QUICK_DEMO_ACCESS_DURATION_HOURS);
      adminStore.recordDemoAccessAuditLog({
        accessPath: 'SESSION',
        customerName: check.registration?.fullName,
        customerEmail: check.registration?.email,
        leadId: demoSession.leadId,
        requestId: grantRef.requestId,
        demoId: demo.id,
        demoSlug: demo.slug,
        verificationStatus:
          check.accessStatus === 'Expired'
            ? 'EXPIRED'
            : check.accessStatus === 'Revoked'
              ? 'REVOKED'
              : 'DENIED',
        reason: check.tenantMismatch ? 'tenant_mismatch' : String(check.accessStatus || check.approvalStatus),
        sessionId: grantRef.sessionId || demoSession.sid,
      });
      return res.status(403).json({
        success: false,
        approvalStatus: check.approvalStatus,
        codeStatus: check.codeStatus,
        accessState: isPending || isRejected ? check.approvalStatus : check.accessStatus,
        error: isPending
          ? PENDING_APPROVAL_PUBLIC_MESSAGE
          : isAwaiting
            ? AWAITING_REDEMPTION_PUBLIC_MESSAGE
            : isRejected
              ? 'Pengajuan akses demo Anda belum dapat disetujui oleh tim Smart Tech Digital Indonesia.'
              : isQuickDemoExpired
                ? 'Masa akses presentasi demo 3 jam Anda telah berakhir. Silakan hubungi tim kami atau ajukan Request Demo.'
                : check.accessStatus === 'Expired'
                  ? 'Masa penggunaan demo 7 × 24 jam (168 jam) telah berakhir.'
                  : check.accessStatus === 'Revoked'
                    ? 'Akses demo Anda telah dicabut atau sesi telah berakhir.'
                    : 'Akses demo tidak valid.',
      });
    }

    (req as any).demoAuthContext = {
      mode: 'registered',
      demo,
      demoSession,
      grantRef,
      registration: check.registration,
      session: check.session,
    };
    return next();
  } catch (err: any) {
    console.error('[DemoAccessMiddleware] Error:', err?.message || err);
    return res.status(503).json({
      success: false,
      errorCode: 'server_error',
      error: 'Terjadi gangguan pada server saat memverifikasi sesi demo.',
    });
  }
}

// Server-Authorized Demo Content Endpoint (protected by centralized strict session + tenant isolation middleware)
app.get('/api/demo-access/content/:slug', requireDemoAccessSession, async (req: Request, res: Response) => {
  const ctx = (req as any).demoAuthContext;

  const evalRes = adminStore.evaluateDemoGrantStatus(ctx.registration);
  return res.json({
    success: true,
    mode: 'registered',
    demo: serializePublicDemoPreview(ctx.demo),
    serverTimeUtc: new Date().toISOString(),
    grant: {
      requestId: ctx.registration.id,
      sessionId: ctx.registration.activeSessionId,
      approvalStatus: evalRes.approvalStatus,
      codeStatus: evalRes.codeStatus,
      approvedAt: ctx.registration.approvedAt,
      codeRedeemedAt: ctx.registration.codeRedeemedAt,
      demoAccessStartedAt: ctx.registration.demoAccessStartedAt || evalRes.grantedAt,
      grantedAt: evalRes.grantedAt,
      expiresAt: ctx.session?.expiresAt || evalRes.expiresAt,
      remainingMs: evalRes.remainingMs,
      accessStatus: evalRes.accessStatus,
      durationHours: ctx.registration.demoDurationHours || DEMO_ACCESS_DURATION_HOURS,
      totalAccessCount: ctx.registration.totalAccessCount,
      lastAccessedAt: ctx.registration.lastAccessedAt,
    },
  });
});

// Explicit Private Demo Session Logout — revokes active session immediately in DB & memory and clears HttpOnly cookie
app.post('/api/demo-access/logout', async (req: Request, res: Response) => {
  try {
    if (!verifySameOriginCsrf(req)) {
      return res.status(403).json({
        success: false,
        errorCode: 'csrf_rejected',
        error: 'Permintaan logout ditolak oleh verifikasi origin.',
      });
    }

    const rawDemoToken = extractDemoAccessToken(req);
    const demoSession = verifyDemoAccessToken(rawDemoToken);
    const slugRaw = typeof req.body?.slug === 'string' ? req.body.slug.trim() : '';

    if (demoSession) {
      const targetGrants = slugRaw
        ? demoSession.grants.filter((g) => g.demoSlug === slugRaw)
        : demoSession.grants;

      if (targetGrants.length > 0) {
        await Promise.all(
          targetGrants.map((g) =>
            adminStore.logoutDemoSession({
              sessionId: g.sessionId || demoSession.sid,
              requestId: g.requestId,
              demoSlug: g.demoSlug,
              leadId: demoSession.leadId,
            })
          )
        );
      } else {
        await adminStore.logoutDemoSession({
          sessionId: demoSession.sid,
          requestId: demoSession.registrationId,
          demoSlug: slugRaw || demoSession.allowedSlugs[0] || 'unknown',
          leadId: demoSession.leadId,
        });
      }
    }

    clearDemoAccessCookie(req, res);
    return res.status(200).json({
      success: true,
      loggedOut: true,
      message: 'Sesi demo berhasil diakhiri.',
    });
  } catch (err: any) {
    console.error('[DemoAccessAPI /logout] Error:', err?.message || err);
    clearDemoAccessCookie(req, res);
    return res.status(200).json({
      success: true,
      loggedOut: true,
      message: 'Sesi demo berhasil diakhiri.',
    });
  }
});

// Admin Audit Log endpoint for Private Demo Access attempts, grants, denials & logouts
app.get('/api/admin/demo-access/audit-logs', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
    const logs = await adminStore.listDemoAccessAuditLogs(limit);
    return res.json({ success: true, data: logs, total: logs.length });
  } catch (err: any) {
    console.error('[DemoAccessAPI /audit-logs] Error:', err?.message || err);
    return res.status(503).json({ success: false, error: 'Gagal memuat log audit demo.' });
  }
});

app.post('/api/demo-access/track', (req: Request, res: Response) => {
  try {
    const maxEvents = process.env.NODE_ENV === 'test' ? 500 : 120;
    const rate = checkPublicFormRateLimit(req, maxEvents, 10 * 60 * 1000);
    if (!rate.allowed) {
      return res.status(429).json({ success: false, error: 'Terlalu banyak aktivitas.' });
    }

    const { slug, eventType, visitorKey } = req.body || {};
    if (!slug || typeof slug !== 'string') {
      return res.status(400).json({ success: false, error: 'Slug demo tidak valid.' });
    }
    if (!eventType || !ALLOWED_PUBLIC_TRACK_EVENTS.has(eventType)) {
      return res.status(400).json({ success: false, error: 'Tipe event tidak valid.' });
    }

    const demo = adminStore.resolveDemoBySlug(slug);
    if (!demo) {
      return res.status(404).json({ success: false, error: 'Demo tidak ditemukan.' });
    }

    const cleanVisitorKey =
      typeof visitorKey === 'string' && visitorKey.trim().length >= 4 && visitorKey.trim().length <= 80
        ? visitorKey.trim().replace(/[^a-zA-Z0-9_-]/g, '')
        : `anon-${Date.now().toString(36)}`;

    const demoSession = verifyDemoAccessToken(extractDemoAccessToken(req));
    const recorded = adminStore.recordDemoAnalyticsEvent({
      eventType,
      demoId: demo.id,
      demoSlug: demo.slug,
      visitorKey: cleanVisitorKey,
      leadId: demoSession?.leadId,
    });

    return res.status(201).json({
      success: true,
      data: { id: recorded.id, eventType: recorded.eventType, demoId: demo.id },
    });
  } catch (err: any) {
    console.error('[DemoAccessAPI /track] Error:', err?.message || err);
    return res.status(500).json({ success: false, error: 'Gagal mencatat aktivitas demo.' });
  }
});

app.post('/api/demo-access/register', async (req: Request, res: Response) => {
  try {
  if (!verifySameOriginCsrf(req)) {
    return res.status(403).json({
      success: false,
      error: 'Permintaan ditolak oleh verifikasi keamanan origin.',
    });
  }

  const maxRegistrations = process.env.NODE_ENV === 'test' ? 80 : 15;
  const rate = checkPublicFormRateLimit(req, maxRegistrations, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: 'Terlalu banyak percobaan registrasi. Silakan coba beberapa menit lagi.',
    });
  }

  const body = req.body || {};
  // Anti-spam honeypot
  if (
    (body._hp && String(body._hp).trim()) ||
    (body.company_fax && String(body.company_fax).trim()) ||
    (body.website_honeypot && String(body.website_honeypot).trim())
  ) {
    return res.status(400).json({ success: false, error: 'Permintaan tidak valid.' });
  }

  const slugRaw = typeof body.slug === 'string' ? body.slug.trim() : '';
  const demo = adminStore.resolveDemoBySlug(slugRaw);
  if (!demo) {
    return res.status(404).json({ success: false, error: 'Demo tidak ditemukan.' });
  }
  if (!demo.active) {
    return res.status(403).json({
      success: false,
      error: 'Demo ini sedang tidak aktif.',
    });
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const { cleaned: whatsappClean, digits: whatsappDigits } = normalizePhoneInput(body.whatsapp);
  const businessName = typeof body.businessName === 'string' ? body.businessName.trim() : '';
  const businessCategory = typeof body.businessCategory === 'string' ? body.businessCategory.trim() : '';
  const selectedServiceRaw = typeof body.selectedService === 'string' ? body.selectedService.trim() : '';
  const consent = body.consent === true;

  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    return res.status(400).json({
      success: false,
      error: 'Nama lengkap wajib diisi (2–120 karakter).',
    });
  }
  if (!email || !isValidEmail(email) || email.length > 160) {
    return res.status(400).json({
      success: false,
      error: 'Alamat email aktif tidak valid.',
    });
  }
  if (!whatsappClean || whatsappDigits.length < 9 || whatsappDigits.length > 16) {
    return res.status(400).json({
      success: false,
      error: 'Nomor WhatsApp tidak valid (minimal 9 digit angka).',
    });
  }
  if (businessName.length > 140) {
    return res.status(400).json({
      success: false,
      error: 'Nama perusahaan terlalu panjang (maksimal 140 karakter).',
    });
  }
  if (businessCategory.length > 100) {
    return res.status(400).json({
      success: false,
      error: 'Kategori bisnis terlalu panjang.',
    });
  }

  const websiteCheck = sanitizeOptionalWebsiteUrl(body.businessWebsite);
  if (!websiteCheck.valid) {
    return res.status(400).json({
      success: false,
      error: 'Format website bisnis tidak valid. Gunakan URL http/https atau nama domain yang benar.',
    });
  }

  const selectedService = ALLOWED_DEMO_SERVICES.has(selectedServiceRaw)
    ? selectedServiceRaw
    : 'Website Development';

  if (!consent) {
    return res.status(400).json({
      success: false,
      error: 'Anda wajib menyetujui Kebijakan Privasi sebelum mengajukan akses demo.',
    });
  }

  const preferredOrigin = getRequestSiteOrigin(req);
  const resolvedRegisterUrl = adminStore.resolveDemoProductAccessUrl({
    demoId: demo.id,
    demoSlug: demo.slug,
    preferredOrigin,
  });
  const demoUrl = resolvedRegisterUrl.valid ? resolvedRegisterUrl.url : '';

  const cleanVisitorKey =
    typeof body.visitorKey === 'string' && body.visitorKey.trim().length >= 4 && body.visitorKey.trim().length <= 80
      ? body.visitorKey.trim().replace(/[^a-zA-Z0-9_-]/g, '')
      : `vis-${Date.now().toString(36)}`;

  // Fast targeted persistence (avoids full 19-table sync/flush blocking the customer submission)
  const resolvedDemoSourcePage = sanitizeSourcePage(body.sourcePage, req) || `/demo/${demo.slug}`;
  const cleanDemoReferralCode =
    typeof body.referralCode === 'string' && body.referralCode.trim()
      ? body.referralCode.trim().slice(0, 32)
      : undefined;
  const cleanDemoReferralSource =
    body.referralSource === 'manual_input' || body.referralSource === 'referral_link'
      ? body.referralSource
      : undefined;
  const cleanCustomerNotes =
    typeof body.additionalInfo === 'string' && body.additionalInfo.trim()
      ? body.additionalInfo.trim().slice(0, 1000)
      : typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim().slice(0, 1000)
        : typeof body.customerNotes === 'string' && body.customerNotes.trim()
          ? body.customerNotes.trim().slice(0, 1000)
          : undefined;

  const canonicalRegWa = whatsappClean.replace(/\D/g, '').replace(/^0/, '62');
  const regLockKey = `${email.toLowerCase()}|${canonicalRegWa}|${demo.slug.toLowerCase()}`;

  const runRegistration = async () => {
    // Re-sync existing leads/requests from PostgreSQL on serverless cold-start before deduplication
    if (pool) {
      await adminStore.reconcileLeadsFromPostgres().catch(() => undefined);
      await adminStore.reconcileDemoRequestsFromPostgres().catch(() => undefined);
    }

    const regResult = adminStore.registerDemoAccess({
      fullName,
      email,
      whatsapp: whatsappClean,
      businessName,
      businessCategory: businessCategory || demo.category,
      businessWebsite: websiteCheck.normalized,
      selectedService,
      demo,
      demoUrl,
      sourcePage: resolvedDemoSourcePage,
      referrer: typeof body.referrer === 'string' ? body.referrer.trim().slice(0, 300) : '',
      visitorKey: cleanVisitorKey,
      referralCode: cleanDemoReferralCode,
      referralSource: cleanDemoReferralSource,
      customerNotes: cleanCustomerNotes,
    });

    let { lead, registration } = regResult;
    const { isRepeatContact, referralStatus, referralMarketingName } = regResult;
    let isDuplicatePending = Boolean(regResult.isDuplicatePending);

    if (pool && !isDuplicatePending) {
      await upsertLeadAndActivitiesInPostgres(lead).catch((err) => {
        console.error('[demo-access/register] Failed to upsert lead to PostgreSQL:', lead.id, err);
      });
      const existingPgPending = await findActivePendingDemoRequestInPostgres(lead.id, demo.slug);
      if (existingPgPending) {
        registration = existingPgPending;
        isDuplicatePending = true;
      } else {
        const upsertRes = await upsertDemoRequestInPostgresWithStatus(registration);
        if (upsertRes.duplicatePending && upsertRes.existingRequest) {
          registration = upsertRes.existingRequest;
          isDuplicatePending = true;
        } else if (!upsertRes.ok) {
          console.error('[demo-access/register] Failed to upsert demo request to PostgreSQL:', registration.id);
        }
      }
    } else if (pool && isDuplicatePending) {
      await upsertDemoRequestInPostgres(registration).catch(() => undefined);
    }

    // Issue a non-privileged request-tracking cookie bound ONLY to registration.id.
    // /verify and /content/:slug ALWAYS require a redeemed session, so demo content remains strictly locked!
    const existingToken = extractDemoAccessToken(req);
    const trackingTtlMs = Date.now() + 30 * 24 * 60 * 60 * 1000;
    const { token } = issueDemoAccessSession({
      leadId: lead.id,
      registrationId: registration.id,
      demoSlug: demo.slug,
      existingToken,
      expiresAtMs: trackingTtlMs,
      sessionId: registration.sessionId,
    });

    setDemoAccessCookie(req, res, token);

    let notifStatus: 'sent' | 'recorded_in_system' =
      registration.customerNotification?.status === 'sent' ? 'sent' : 'recorded_in_system';
    if (!isDuplicatePending && registration.email) {
      try {
        const emailRes = await sendEmailNotification({
          to: registration.email,
          subject: `Pengajuan Akses Demo Diterima (${registration.id}) — Smart Tech Digital Indonesia`,
          text: `Halo ${registration.fullName},\n\n${PENDING_APPROVAL_PUBLIC_MESSAGE}\n\nID Pengajuan: ${registration.id}\nDemo: ${demo.name}\nStatus: Pending Approval\n\nSalam,\nTim Smart Tech Digital Indonesia`,
        });
        if (emailRes.status === 'sent') {
          notifStatus = 'sent';
          adminStore.updateDemoCustomerNotification(registration.id, {
            status: 'sent',
            channel: 'email',
            type: 'pending_approval',
            message: PENDING_APPROVAL_PUBLIC_MESSAGE,
            updatedAt: new Date().toISOString(),
            provider: emailRes.provider,
          });
          await adminStore.flushToStorage();
        }
      } catch {
        // Keep recorded_in_system status honestly
      }
    }

    return res.status(isDuplicatePending ? 200 : 201).json({
      success: true,
      granted: false,
      isDuplicatePending,
      approvalStatus: registration.approvalStatus || 'Pending Approval',
      codeStatus: registration.codeStatus || 'Not Issued',
      accessStatus: registration.accessStatus || 'Not Granted',
      message: PENDING_APPROVAL_PUBLIC_MESSAGE,
      data: {
        token,
        requestToken: token,
        leadId: lead.id,
        registrationId: registration.id,
        isRepeatContact,
        isDuplicatePending,
        referralStatus,
        referralMarketingName: referralStatus === 'valid' ? referralMarketingName : undefined,
        approvalStatus: registration.approvalStatus,
        codeStatus: registration.codeStatus || 'Not Issued',
        accessStatus: registration.accessStatus,
        demo: serializePublicDemoPreview(demo),
        requestInfo: {
          requestId: registration.id,
          demoName: registration.demoName,
          demoSlug: registration.demoSlug,
          approvalStatus: registration.approvalStatus,
          codeStatus: registration.codeStatus || 'Not Issued',
          accessStatus: registration.accessStatus || 'Not Granted',
          submittedAt: registration.registeredAt,
          fullName: registration.fullName,
          businessName: registration.businessName,
          customerNotificationMessage: PENDING_APPROVAL_PUBLIC_MESSAGE,
          customerNotificationStatus: notifStatus,
        },
      },
    });
  };

  // Serialize concurrent requests for the same (email/wa, demoSlug) in this instance
  const prior = inFlightDemoRegistrations.get(regLockKey);
  if (prior) {
    await prior.catch(() => undefined);
  }
  const current = runRegistration().finally(() => {
    if (inFlightDemoRegistrations.get(regLockKey) === current) {
      inFlightDemoRegistrations.delete(regLockKey);
    }
  });
  inFlightDemoRegistrations.set(regLockKey, current);
  return await current;
  } catch (err: any) {
    console.error('[DemoAccessAPI /register] Error:', err?.message || err);
    return res.status(503).json({
      success: false,
      granted: false,
      errorCode: 'server_error',
      error: 'Terjadi gangguan pada server saat mengirim pengajuan demo. Silakan coba lagi.',
    });
  }
});

// Private Demo Access Code Redemption Endpoint (Single-Use, Demo-Bound, CSPRNG Hash-Verified, Rate-Limited)
app.post('/api/demo-access/redeem', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const redeemRequestId = `RDM-${startedAt.toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const slugForLog = typeof req.body?.slug === 'string' ? req.body.slug.trim() : '';
  try {
  if (!verifySameOriginCsrf(req)) {
    return res.status(403).json({
      success: false,
      granted: false,
      errorCode: 'csrf_rejected',
      error: 'Permintaan ditolak oleh verifikasi keamanan origin.',
    });
  }

  const rate = checkCodeRedeemRateLimit(req);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec || 60));
    return res.status(429).json({
      success: false,
      granted: false,
      errorCode: 'rate_limited',
      error: `Terlalu banyak percobaan kode akses. Silakan coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }

  const slugRaw = slugForLog;
  const codeRaw = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

  if (!codeRaw || codeRaw.length > 160) {
    return res.status(400).json({
      success: false,
      granted: false,
      errorCode: 'invalid',
      reason: 'invalid_format',
      error: 'Masukkan kode akses demo yang diberikan oleh tim Smart Tech.',
    });
  }

  let demo = slugRaw ? adminStore.resolveDemoBySlug(slugRaw) : undefined;
  let resolvedFromCommonEntry = false;

  // Common Demo Access entry point (/demo-access): allow omitting slug and resolve assigned demo product from the central code DB.
  if (!slugRaw && AdminStore.isOwnerDemoCodeCandidate(codeRaw)) {
    const normalizedOwnerInput = AdminStore.normalizeOwnerDemoCodeInput(codeRaw);
    if (!normalizedOwnerInput) {
      return res.status(400).json({
        success: false,
        granted: false,
        errorCode: 'invalid',
        reason: 'invalid_format',
        failureReason: 'INVALID_FORMAT',
        error: 'Kode tidak valid. Gunakan format resmi tanpa spasi seperti SDI482731 atau DEMOSDI482.',
      });
    }
    const lookup = await adminStore.lookupOwnerDemoCode(normalizedOwnerInput);
    if (!lookup) {
      return res.status(401).json({
        success: false,
        granted: false,
        errorCode: 'invalid',
        reason: 'not_found',
        failureReason: 'NOT_FOUND',
        error: 'Kode tidak valid. Kode akses tidak ditemukan di sistem.',
      });
    }
    const lookupStatus = String(lookup.status || '').trim().toUpperCase();
    if (lookupStatus === 'REVOKED') {
      return res.status(403).json({
        success: false,
        granted: false,
        errorCode: 'revoked',
        reason: 'revoked',
        failureReason: 'REVOKED',
        error: 'Kode akses ini telah dicabut oleh administrator dan tidak lagi berlaku.',
      });
    }
    if (lookupStatus === 'USED') {
      return res.status(409).json({
        success: false,
        granted: false,
        errorCode: 'already_used',
        reason: 'already_used',
        failureReason: 'ALREADY_USED',
        error: 'Kode akses ini sudah tidak aktif (status USED). Silakan hubungi tim SmartTech untuk mendapatkan kode aktif.',
      });
    }
    if (lookupStatus !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        granted: false,
        errorCode: 'inactive',
        reason: 'inactive',
        failureReason: 'INACTIVE',
        error: 'Kode akses ini sedang tidak aktif. Silakan hubungi tim SmartTech.',
      });
    }
    const lookupSource = AdminStore.normalizeGenerationSource(
      lookup.sourceType,
      Boolean(lookup.demoRequestId),
      lookup.code
    );
    const isOwnerGlobalLookup =
      lookupSource === 'OWNER_GENERATED' ||
      lookup.scope === 'GLOBAL' ||
      AdminStore.isOwnerPresentationCodeFormat(lookup.code);

    const lookupCreatedMs = lookup.createdAt ? Date.parse(lookup.createdAt) : NaN;
    const rawExpiresMs = lookup.expiresAt ? Date.parse(lookup.expiresAt) : NaN;
    const ownerCapMs = Number.isFinite(lookupCreatedMs)
      ? lookupCreatedMs + QUICK_DEMO_ACCESS_DURATION_HOURS * 60 * 60 * 1000
      : NaN;
    const effectiveExpiresMs = isOwnerGlobalLookup
      ? Number.isFinite(rawExpiresMs) && Number.isFinite(ownerCapMs)
        ? Math.min(rawExpiresMs, ownerCapMs)
        : Number.isFinite(ownerCapMs)
          ? ownerCapMs
          : rawExpiresMs
      : rawExpiresMs;
    if (Number.isFinite(effectiveExpiresMs) && Date.now() >= effectiveExpiresMs) {
      return res.status(410).json({
        success: false,
        granted: false,
        accessState: 'Expired',
        errorCode: 'expired',
        reason: 'expired',
        failureReason: 'EXPIRED',
        error: isOwnerGlobalLookup
          ? 'Kode presentasi Owner telah kedaluwarsa (batas waktu 3 jam).'
          : 'Kode demo telah kedaluwarsa. Silakan ajukan Request Demo melalui formulir yang tersedia.',
      });
    }
    const boundCategory = String(lookup.demoCategory || '').trim();
    if (!boundCategory || boundCategory.toLowerCase() === 'all') {
      if (isOwnerGlobalLookup) {
        const firstActiveDemo = adminStore.getManagedDemos(false)[0];
        if (!firstActiveDemo) {
          return res.status(404).json({
            success: false,
            granted: false,
            errorCode: 'demo_unavailable',
            reason: 'demo_unavailable',
            failureReason: 'DEMO_UNAVAILABLE',
            error: 'Tidak ada produk demo aktif yang tersedia saat ini.',
          });
        }
        demo = firstActiveDemo;
      } else {
        return res.status(400).json({
          success: false,
          granted: false,
          errorCode: 'invalid',
          reason: 'wrong_demo',
          failureReason: 'CATEGORY_MISMATCH',
          error: 'Kode demo ini belum terikat pada produk demo tertentu. Silakan hubungi tim Smart Tech.',
        });
      }
    } else {
      demo = adminStore.resolveDemoBySlug(boundCategory);
      if (!demo) {
        return res.status(404).json({
          success: false,
          granted: false,
          errorCode: 'demo_unavailable',
          reason: 'demo_unavailable',
          failureReason: 'DEMO_UNAVAILABLE',
          error: 'Produk demo yang terhubung dengan kode ini tidak ditemukan.',
        });
      }
      if (!demo.active) {
        return res.status(403).json({
          success: false,
          granted: false,
          errorCode: 'demo_unavailable',
          reason: 'demo_unavailable',
          failureReason: 'DEMO_UNAVAILABLE',
          error: 'Produk demo yang terhubung dengan kode ini sedang tidak tersedia.',
        });
      }
    }
    resolvedFromCommonEntry = true;
  } else if (!slugRaw && !AdminStore.isOwnerDemoCodeCandidate(codeRaw)) {
    const legacyLookup = await adminStore.lookupDemoAccessCodeByRawCode(codeRaw);
    if (legacyLookup) {
      demo =
        adminStore.resolveDemoBySlug(legacyLookup.demoSlug) ||
        adminStore.resolveDemoBySlug(legacyLookup.demoId);
      if (!demo) {
        return res.status(404).json({
          success: false,
          granted: false,
          errorCode: 'demo_unavailable',
          reason: 'demo_unavailable',
          failureReason: 'DEMO_UNAVAILABLE',
          error: 'Produk demo yang terhubung dengan kode ini tidak ditemukan.',
        });
      }
      if (!demo.active) {
        return res.status(403).json({
          success: false,
          granted: false,
          errorCode: 'demo_unavailable',
          reason: 'demo_unavailable',
          failureReason: 'DEMO_UNAVAILABLE',
          error: 'Produk demo yang terhubung dengan kode ini sedang tidak tersedia.',
        });
      }
      resolvedFromCommonEntry = true;
    }
  }

  if (!slugRaw && !demo) {
    return res.status(401).json({
      success: false,
      granted: false,
      errorCode: 'invalid',
      reason: 'invalid_format',
      failureReason: 'INVALID_FORMAT',
      error: 'Kode akses demo tidak valid. Masukkan kode akses resmi dari Smart Tech Digital Indonesia.',
    });
  }

  if (!demo) {
    return res.status(404).json({
      success: false,
      granted: false,
      errorCode: 'invalid',
      reason: 'not_found',
      failureReason: 'NOT_FOUND',
      error: 'Demo tidak ditemukan.',
    });
  }
  if (!demo.active) {
    return res.status(403).json({
      success: false,
      granted: false,
      errorCode: 'demo_unavailable',
      reason: 'demo_unavailable',
      failureReason: 'DEMO_UNAVAILABLE',
      error: 'Produk demo ini sedang tidak tersedia.',
    });
  }

  // PATH 1: Centralized Demo Access Code ("DEMOSDI###+") — multi-use, product-bound, expiry-enforced
  if (AdminStore.isOwnerDemoCodeCandidate(codeRaw)) {
    const normalizedOwnerCode = AdminStore.normalizeOwnerDemoCodeInput(codeRaw);
    const existingToken = extractDemoAccessToken(req);
    const existingSession = verifyDemoAccessToken(existingToken);
    const grantRef = getGrantRefForSlug(existingSession, demo.slug);
    let resolvedRegistrationId = grantRef?.requestId;

    if (
      !resolvedRegistrationId &&
      typeof req.body?.requestId === 'string' &&
      req.body.requestId.trim() &&
      typeof req.body?.email === 'string' &&
      req.body.email.trim()
    ) {
      const candidateReg = adminStore.getDemoRegistrationById(req.body.requestId.trim());
      if (
        candidateReg &&
        candidateReg.email.toLowerCase() === req.body.email.trim().toLowerCase() &&
        (candidateReg.demoSlug === demo.slug || candidateReg.demoId === demo.id)
      ) {
        resolvedRegistrationId = candidateReg.id;
      }
    }

    const rawCust = req.body?.customerInfo && typeof req.body.customerInfo === 'object'
      ? req.body.customerInfo
      : undefined;
    const customerInfo =
      rawCust &&
      typeof rawCust.fullName === 'string' &&
      typeof rawCust.email === 'string' &&
      typeof rawCust.whatsapp === 'string' &&
      typeof rawCust.businessName === 'string'
        ? {
            fullName: rawCust.fullName.trim(),
            email: rawCust.email.trim(),
            whatsapp: rawCust.whatsapp.trim(),
            businessName: rawCust.businessName.trim(),
          }
        : undefined;

    const ownerRedemption = await adminStore.redeemOwnerDemoCode({
      code: codeRaw,
      canonicalSlug: demo.slug,
      demoId: demo.id,
      registrationId: resolvedRegistrationId,
      preferredLeadId: existingSession?.leadId,
      customerInfo,
    });

    if (!ownerRedemption.success || !ownerRedemption.registration || !ownerRedemption.session) {
      const reason = ownerRedemption.reason || ownerRedemption.errorCode || 'invalid';
      const standardizedFailureReason =
        ownerRedemption.failureReason ||
        (reason === 'not_found'
          ? 'NOT_FOUND'
          : reason === 'expired'
            ? 'EXPIRED'
            : reason === 'revoked'
              ? 'REVOKED'
              : reason === 'inactive'
                ? 'INACTIVE'
                : reason === 'demo_unavailable'
                  ? 'DEMO_UNAVAILABLE'
                  : reason === 'already_used'
                    ? 'ALREADY_USED'
                    : reason === 'wrong_demo'
                      ? 'CATEGORY_MISMATCH'
                      : reason === 'db_not_configured'
                        ? 'DB_NOT_CONFIGURED'
                        : reason === 'invalid_format'
                          ? 'INVALID_FORMAT'
                          : 'DB_QUERY_ERROR');
      const lookupFound =
        typeof ownerRedemption.dbLookupFound === 'boolean'
          ? ownerRedemption.dbLookupFound
          : reason !== 'not_found' &&
            reason !== 'invalid_format' &&
            reason !== 'db_not_configured';
      const dbIdentity = getDatabaseIdentityDiagnostics();
      const dbHealth = getOwnerDemoDbHealthState();
      console.warn('[OwnerDemoCode REDEEM] Denied:', {
        timestamp: new Date().toISOString(),
        requestId: redeemRequestId,
        operation: 'OWNER_DEMO_CODE_REDEEM',
        codeRef: normalizedOwnerCode || 'INVALID_FORMAT',
        dbConnected: dbHealth.dbConnected,
        tableExists: dbHealth.tableExists,
        dbInsertSuccess: null,
        dbLookupFound: lookupFound,
        storageMode: dbIdentity.storageMode,
        environment: dbIdentity.environment,
        targetDemoSlug: demo.slug,
        httpStatus: ownerRedemption.statusCode || 401,
        failureReason: standardizedFailureReason,
        durationMs: Date.now() - startedAt,
        codeStatus:
          reason === 'already_used'
            ? 'USED'
            : reason === 'revoked'
              ? 'REVOKED'
              : reason === 'expired'
                ? 'EXPIRED'
                : reason === 'not_found'
                  ? 'NOT_FOUND'
                  : reason === 'invalid_format'
                    ? 'INVALID_FORMAT'
                    : 'ACTIVE',
        storage: dbIdentity,
      });
      return res.status(ownerRedemption.statusCode || 401).json({
        success: false,
        granted: false,
        requestId: redeemRequestId,
        ...(reason === 'expired' ? { accessState: 'Expired' } : {}),
        errorCode: ownerRedemption.errorCode || 'invalid',
        reason,
        failureReason: standardizedFailureReason,
        error: ownerRedemption.error || 'Kode demo tidak valid.',
      });
    }

    const reg = ownerRedemption.registration;
    const session = ownerRedemption.session;
    const liveEval = adminStore.evaluateDemoGrantStatus(reg);
    const { token } = issueDemoAccessSession({
      leadId: reg.leadId,
      registrationId: reg.id,
      demoSlug: demo.slug,
      existingToken,
      expiresAtMs: Date.parse(session.expiresAt),
      sessionId: session.id,
      accessPath: 'GENERATED',
    });

    setDemoAccessCookie(req, res, token);

    const dbIdentity = getDatabaseIdentityDiagnostics();
    const dbHealth = getOwnerDemoDbHealthState();
    console.info('[OwnerDemoCode REDEEM] Granted:', {
      timestamp: new Date().toISOString(),
      requestId: redeemRequestId,
      operation: 'OWNER_DEMO_CODE_REDEEM',
      codeRef: ownerRedemption.ownerCode?.code || normalizedOwnerCode,
      dbConnected: dbHealth.dbConnected,
      tableExists: dbHealth.tableExists,
      dbInsertSuccess: null,
      dbLookupFound: true,
      storageMode: dbIdentity.storageMode,
      environment: dbIdentity.environment,
      targetDemoSlug: demo.slug,
      httpStatus: 200,
      failureReason: null,
      durationMs: Date.now() - startedAt,
      codeStatus: ownerRedemption.ownerCode?.status || 'ACTIVE',
      demoCategory: demo.slug,
      storage: dbIdentity,
    });

    const generationSource = AdminStore.normalizeGenerationSource(
      ownerRedemption.ownerCode?.sourceType,
      Boolean(ownerRedemption.ownerCode?.demoRequestId),
      ownerRedemption.ownerCode?.code
    );
    const isOwnerGlobalGrant =
      generationSource === 'OWNER_GENERATED' ||
      ownerRedemption.ownerCode?.scope === 'GLOBAL' ||
      AdminStore.isOwnerPresentationCodeFormat(ownerRedemption.ownerCode?.code);
    const responseScope: 'GLOBAL' | 'SINGLE_PRODUCT' = isOwnerGlobalGrant ? 'GLOBAL' : 'SINGLE_PRODUCT';
    const createdMs = ownerRedemption.ownerCode?.createdAt
      ? Date.parse(ownerRedemption.ownerCode.createdAt)
      : Date.now();
    const expiresMs = Date.parse(session.expiresAt);
    const effectiveDurationHours = Math.max(
      1,
      Math.round((expiresMs - (Number.isFinite(createdMs) ? createdMs : Date.now())) / (60 * 60 * 1000))
    );
    const effectiveDurationLabel =
      effectiveDurationHours >= 24
        ? `${Math.round(effectiveDurationHours / 24)} hari`
        : `${effectiveDurationHours} jam`;

    return res.status(200).json({
      success: true,
      granted: true,
      mode: 'registered',
      accessPath: generationSource,
      generationSource,
      scope: responseScope,
      ownerQuickDemo: true,
      ownerCode: ownerRedemption.ownerCode?.code,
      resolvedFromCommonEntry,
      redirectRoute: `/demo/${demo.slug}`,
      message: `Kode berhasil diverifikasi untuk ${demo.name}. Akses produk ini aktif hingga batas masa berlaku kode (${effectiveDurationLabel}).`,
      token,
      demo: serializePublicDemoPreview(demo),
      serverTimeUtc: new Date().toISOString(),
      grant: {
        requestId: reg.id,
        sessionId: session.id,
        approvalStatus: 'Approved',
        codeStatus: 'ACTIVE',
        approvedAt: reg.approvedAt,
        codeRedeemedAt: reg.codeRedeemedAt,
        demoAccessStartedAt: session.startedAt,
        grantedAt: session.startedAt,
        expiresAt: session.expiresAt,
        remainingMs: liveEval.remainingMs,
        accessStatus: liveEval.accessStatus,
        durationHours: effectiveDurationHours,
        usageCount: ownerRedemption.ownerCode?.usageCount ?? reg.totalAccessCount,
        totalAccessCount: reg.totalAccessCount,
        lastAccessedAt: ownerRedemption.ownerCode?.lastUsedAt ?? reg.lastAccessedAt,
        platform: req.body?.platform === 'android' ? 'android' : 'web',
      },
      apk: {
        available: Boolean(demo.apkUrl),
        url: demo.apkUrl || null,
        version: demo.apkVersion || null,
        fileSize: demo.apkFileSize || null,
      },
    });
  }

  // PATH 2: Admin-Approved Request Demo Access Code ("ST-XXXX-XXXX-XXXX") — fast indexed PG lookup + atomic claim
  const redemption = await adminStore.redeemDemoAccessCodeFast({
    code: codeRaw,
    canonicalSlug: demo.slug,
    demoId: demo.id,
  });

  if (!redemption.success || !redemption.registration || !redemption.session) {
    // Security: NEVER leak prospect email, name, or account details on error
    return res.status(redemption.statusCode || 401).json({
      success: false,
      granted: false,
      errorCode: redemption.errorCode || 'invalid',
      reason: redemption.reason || redemption.errorCode || 'invalid',
      error: redemption.error || 'Kode akses tidak ditemukan.',
    });
  }

  const reg = redemption.registration;
  const session = redemption.session;
  const liveEval = adminStore.evaluateDemoGrantStatus(reg);

  const existingToken = extractDemoAccessToken(req);
  const { token } = issueDemoAccessSession({
    leadId: reg.leadId,
    registrationId: reg.id,
    demoSlug: demo.slug,
    existingToken,
    expiresAtMs: Date.parse(session.expiresAt),
    sessionId: session.id,
    accessPath: 'REQUEST_APPROVED',
  });

  setDemoAccessCookie(req, res, token);

  return res.status(200).json({
    success: true,
    granted: true,
    mode: 'registered',
    accessPath: 'REQUEST_APPROVED',
    resolvedFromCommonEntry,
    redirectRoute: `/demo/${demo.slug}`,
    message:
      'Kode berhasil diverifikasi. Masa penggunaan demo berlaku selama maksimal 7 × 24 jam sejak sekarang.',
    token,
    demo: serializePublicDemoPreview(demo),
    serverTimeUtc: new Date().toISOString(),
    grant: {
      requestId: reg.id,
      sessionId: session.id,
      approvalStatus: 'Approved',
      codeStatus: 'Redeemed',
      approvedAt: reg.approvedAt,
      codeRedeemedAt: reg.codeRedeemedAt,
      demoAccessStartedAt: session.startedAt,
      grantedAt: session.startedAt,
      expiresAt: session.expiresAt,
      remainingMs: liveEval.remainingMs,
      accessStatus: liveEval.accessStatus,
      totalAccessCount: reg.totalAccessCount,
      lastAccessedAt: reg.lastAccessedAt,
    },
  });
  } catch (err: any) {
    const classified = classifyPostgresError(err);
    const dbIdentity = getDatabaseIdentityDiagnostics();
    const dbHealth = getOwnerDemoDbHealthState();
    const rawCodeInput = typeof req.body?.code === 'string' ? req.body.code : '';
    const safeCodeRef = AdminStore.normalizeOwnerDemoCodeInput(rawCodeInput) || null;
    console.error('[OwnerDemoCode REDEEM] Server/DB Error:', {
      timestamp: new Date().toISOString(),
      requestId: redeemRequestId,
      operation: 'OWNER_DEMO_CODE_REDEEM',
      codeRef: safeCodeRef,
      dbConnected: dbHealth.dbConnected,
      tableExists: dbHealth.tableExists,
      dbInsertSuccess: null,
      dbLookupFound: false,
      storageMode: dbIdentity.storageMode,
      environment: dbIdentity.environment,
      targetDemoSlug: slugForLog || null,
      httpStatus: classified.httpStatus,
      failureReason: classified.failureReason,
      durationMs: Date.now() - startedAt,
      errorCode: classified.errorCode,
      pgCode: classified.pgCode,
      storage: dbIdentity,
      poolStats: getPoolDiagnostics(),
    });
    return res.status(classified.httpStatus).json({
      success: false,
      granted: false,
      requestId: redeemRequestId,
      errorCode: 'server_error',
      reason: classified.failureReason.toLowerCase(),
      failureReason: classified.failureReason,
      error:
        classified.failureReason === 'DB_CONNECTION_TIMEOUT'
          ? 'Permintaan validasi kode memakan waktu terlalu lama. Silakan coba lagi.'
          : classified.failureReason === 'SCHEMA_NOT_READY'
            ? 'Skema database sedang diperbarui saat validasi kode demo. Silakan coba lagi.'
            : 'Terjadi gangguan pada server saat memvalidasi kode akses demo. Silakan coba lagi.',
    });
  }
});

// ============================================================================
// ADMIN QUICK DEMO CODE GENERATOR APIS (EXISTING ADMIN AUTH, NO PIN, 6-HOUR ALL-CATEGORY CODES)
// Strictly authenticated via existing Admin Auth (st_admin_session) — never unlocks customer demos.
// ============================================================================

function attachOwnerDemoRequestId(req: Request, res: Response, next: NextFunction): void {
  const incoming =
    typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id'].trim().length <= 64
      ? req.headers['x-request-id'].trim().replace(/[^A-Za-z0-9_-]/g, '')
      : '';
  const requestId =
    incoming ||
    `ODC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const startedAt = Date.now();
  let lastCompletedStage = 'REQUEST_RECEIVED';
  const stageLog = (stage: string, meta?: Record<string, unknown>) => {
    lastCompletedStage = stage;
    console.info('[OwnerDemoCode STAGE]', {
      requestId,
      stage,
      elapsedMs: Date.now() - startedAt,
      ...(meta || {}),
    });
  };
  (req as any).ownerDemoRequestId = requestId;
  (req as any).ownerDemoStartedAt = startedAt;
  (req as any).ownerDemoLogStage = stageLog;
  (req as any).getOwnerDemoLastStage = () => lastCompletedStage;
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method.toUpperCase() === 'POST' && String(req.path || '').includes('/generate')) {
    stageLog('REQUEST_RECEIVED', {
      method: req.method,
      path: req.path,
      hasIdempotencyHeader: Boolean(req.headers['x-idempotency-key']),
    });
  }
  next();
}

function isAuthorizedQuickDemoAdmin(
  user: { email?: string; role?: string } | null | undefined
): boolean {
  if (!user || !user.email) return false;
  const cleanEmail = user.email.trim().toLowerCase();
  const configuredAdminEmail = getConfiguredAdminEmail().trim().toLowerCase();
  const upperRole = String(user.role || '').trim().toUpperCase();
  // STRICT MASTER RULE: Only authenticated Super Admin / Owner may generate, view, or revoke Owner Presentation Codes.
  // Regular ADMIN, MARKETING, and CUSTOMER roles are explicitly denied.
  if (upperRole === 'SUPER_ADMIN' || upperRole === 'SUPER ADMIN' || upperRole === 'OWNER') return true;
  if (configuredAdminEmail && cleanEmail === configuredAdminEmail) return true;
  return false;
}

function requireQuickDemoAdmin(req: Request, res: Response, next: NextFunction): void {
  const adminUser = (req as any).adminUser as
    | { email?: string; name?: string; role?: string }
    | undefined;
  const logStage = (req as any).ownerDemoLogStage as
    | ((stage: string, meta?: Record<string, unknown>) => void)
    | undefined;
  if (!adminUser || !isAuthorizedQuickDemoAdmin(adminUser)) {
    logStage?.('OWNER_PERMISSION_CHECK', { ok: false, role: adminUser?.role || null });
    res.status(403).json({
      success: false,
      requestId: String((req as any).ownerDemoRequestId || ''),
      failedStage: 'OWNER_PERMISSION_CHECK',
      code: 'UNAUTHORIZED_OWNER_ROLE',
      error: 'Akses ditolak. Hanya akun Super Admin / Owner terautentikasi yang diizinkan mengelola kode presentasi Owner.',
    });
    return;
  }
  logStage?.('OWNER_PERMISSION_CHECK', { ok: true, role: adminUser.role || null });
  next();
}

app.get(
  '/api/owner-demo-codes/session',
  attachOwnerDemoRequestId,
  async (req: Request, res: Response) => {
    const requestId = String((req as any).ownerDemoRequestId || '');
    try {
      res.setHeader('Cache-Control', 'no-store');
      const rate = checkPublicFormRateLimit(
        req,
        process.env.NODE_ENV === 'test' ? 120 : 60,
        5 * 60 * 1000
      );
      if (!rate.allowed) {
        return res.status(429).json({
          success: false,
          requestId,
          verified: false,
          code: 'RATE_LIMITED',
          retryAfterSec: rate.retryAfterSec,
          error: `Terlalu banyak permintaan pemeriksaan sesi. Coba lagi dalam ${rate.retryAfterSec} detik.`,
        });
      }

      const adminSession = await resolveOptionalAdminSession(req);
      if (!adminSession || !isAuthorizedQuickDemoAdmin(adminSession)) {
        return res.status(200).json({
          success: true,
          requestId,
          verified: false,
          code: 'ADMIN_AUTH_REQUIRED',
        });
      }
      const expiresAtIso = new Date(adminSession.exp).toISOString();
      const remainingSec = Math.max(0, Math.floor((adminSession.exp - Date.now()) / 1000));
      return res.status(200).json({
        success: true,
        requestId,
        verified: true,
        session: {
          email: adminSession.email,
          name: adminSession.name,
          role: adminSession.role,
          expiresAt: expiresAtIso,
          remainingSec,
        },
      });
    } catch (err: any) {
      const classified = classifyPostgresError(err);
      console.error('[OwnerDemoSession GET] Failure:', {
        requestId,
        errorCode: classified.errorCode,
        pgCode: classified.pgCode,
        detail: classified.technicalDetail,
      });
      return res.status(classified.httpStatus).json({
        success: false,
        requestId,
        verified: false,
        code: classified.errorCode,
        error: 'Gagal memeriksa sesi autentikasi Admin.',
      });
    }
  }
);

// Public read-only product metadata for Demo Web pages (e.g. SMARTPOS Android APK download availability)
app.get('/api/demo-access/product-meta/:slug', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const slugRaw = String(req.params.slug || '').trim();
  const demo = adminStore.resolveDemoBySlug(slugRaw);
  if (!demo) {
    return res.status(404).json({ success: false, error: 'Produk demo tidak ditemukan.' });
  }
  const resolved = adminStore.resolveDemoProductAccessUrl({
    demoId: demo.id,
    demoSlug: demo.slug,
    preferredOrigin: getRequestSiteOrigin(req),
  });
  return res.json({
    success: true,
    data: {
      demoId: demo.id,
      slug: demo.slug,
      name: demo.name,
      category: demo.category,
      active: Boolean(demo.active),
      websiteUrl: resolved.valid ? resolved.url : '',
      websiteAvailable: Boolean(demo.active && resolved.valid),
      apkAvailable: Boolean(demo.apkUrl && demo.apkUrl.trim()),
      apkUrl: demo.apkUrl && demo.apkUrl.trim() ? demo.apkUrl.trim() : null,
      apkVersion: demo.apkVersion || null,
      apkFileSize: demo.apkFileSize || null,
    },
  });
});

// Multi-platform central Demo Access code validator (Website + Android APK share owner_demo_codes without single-use consumption or expiry reset)
app.post('/api/demo-access/validate-code', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const rate = checkCodeRedeemRateLimit(req);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec || 60));
    return res.status(429).json({
      success: false,
      valid: false,
      errorCode: 'rate_limited',
      error: `Terlalu banyak percobaan kode akses. Silakan coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }

  const codeRaw = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const slugRaw = typeof req.body?.slug === 'string' ? req.body.slug.trim() : '';
  const platform: 'web' | 'android' = req.body?.platform === 'android' ? 'android' : 'web';

  const normalizedCode = AdminStore.normalizeOwnerDemoCodeInput(codeRaw);
  if (!normalizedCode) {
    return res.status(400).json({
      success: false,
      valid: false,
      errorCode: 'invalid_format',
      error: 'Kode akses tidak valid. Gunakan format resmi tanpa spasi seperti SDI482731 atau DEMOSDI482.',
    });
  }

  const targetDemo = slugRaw ? adminStore.resolveDemoBySlug(slugRaw) : undefined;
  if (slugRaw && (!targetDemo || !targetDemo.active)) {
    return res.status(404).json({
      success: false,
      valid: false,
      errorCode: 'demo_unavailable',
      error: 'Produk demo tidak ditemukan atau sedang tidak aktif.',
    });
  }

  const lookup = await adminStore.lookupOwnerDemoCode(normalizedCode);
  if (!lookup) {
    adminStore.recordDemoAccessAuditLog({
      codeRef: normalizedCode,
      accessPath: 'GENERATED',
      demoId: targetDemo?.id,
      demoSlug: targetDemo?.slug || slugRaw || undefined,
      verificationStatus: 'DENIED',
      reason: `validate_${platform}_not_found`,
    });
    return res.status(401).json({
      success: false,
      valid: false,
      errorCode: 'not_found',
      error: 'Kode akses tidak ditemukan di sistem.',
    });
  }

  const statusUpper = String(lookup.status || '').trim().toUpperCase();
  if (statusUpper === 'REVOKED') {
    adminStore.recordDemoAccessAuditLog({
      codeRef: normalizedCode,
      accessPath: 'GENERATED',
      demoId: targetDemo?.id,
      demoSlug: targetDemo?.slug || slugRaw || undefined,
      verificationStatus: 'DENIED',
      reason: `validate_${platform}_revoked`,
    });
    return res.status(403).json({
      success: false,
      valid: false,
      status: 'REVOKED',
      errorCode: 'revoked',
      error: 'Kode akses ini telah dicabut oleh administrator dan tidak lagi berlaku.',
    });
  }
  if (statusUpper === 'USED') {
    return res.status(409).json({
      success: false,
      valid: false,
      status: 'USED',
      errorCode: 'already_used',
      error: 'Kode akses ini sudah dinonaktifkan (status USED).',
    });
  }
  if (statusUpper !== 'ACTIVE') {
    return res.status(403).json({
      success: false,
      valid: false,
      status: statusUpper || 'INACTIVE',
      errorCode: 'inactive',
      error: 'Kode akses ini sedang tidak aktif.',
    });
  }

  const lookupSource = AdminStore.normalizeGenerationSource(
    lookup.sourceType,
    Boolean(lookup.demoRequestId),
    lookup.code
  );
  const isOwnerGlobalLookup =
    lookupSource === 'OWNER_GENERATED' ||
    lookup.scope === 'GLOBAL' ||
    AdminStore.isOwnerPresentationCodeFormat(lookup.code);
  const lookupScope: 'GLOBAL' | 'SINGLE_PRODUCT' = isOwnerGlobalLookup ? 'GLOBAL' : 'SINGLE_PRODUCT';

  const lookupCreatedMs = lookup.createdAt ? Date.parse(lookup.createdAt) : NaN;
  const rawExpiresMs = lookup.expiresAt ? Date.parse(lookup.expiresAt) : NaN;
  const ownerCapMs = Number.isFinite(lookupCreatedMs) ? lookupCreatedMs + 3 * 60 * 60 * 1000 : NaN;
  const effectiveExpiresMs = isOwnerGlobalLookup
    ? Number.isFinite(rawExpiresMs) && Number.isFinite(ownerCapMs)
      ? Math.min(rawExpiresMs, ownerCapMs)
      : Number.isFinite(ownerCapMs)
        ? ownerCapMs
        : rawExpiresMs
    : rawExpiresMs;
  const effectiveExpiresIso = Number.isFinite(effectiveExpiresMs)
    ? new Date(effectiveExpiresMs).toISOString()
    : lookup.expiresAt || null;

  if (Number.isFinite(effectiveExpiresMs) && Date.now() >= effectiveExpiresMs) {
    adminStore.recordDemoAccessAuditLog({
      codeRef: normalizedCode,
      accessPath: 'GENERATED',
      demoId: targetDemo?.id,
      demoSlug: targetDemo?.slug || slugRaw || undefined,
      verificationStatus: 'DENIED',
      reason: `validate_${platform}_expired`,
    });
    return res.status(410).json({
      success: false,
      valid: false,
      status: 'EXPIRED',
      sourceType: lookupSource,
      scope: lookupScope,
      errorCode: 'expired',
      expiresAt: effectiveExpiresIso,
      error: isOwnerGlobalLookup
        ? 'Kode presentasi Owner telah kedaluwarsa (batas waktu 3 jam).'
        : 'Kode demo telah kedaluwarsa. Silakan ajukan Request Demo baru.',
    });
  }

  // Only enforce single-product binding for non-global (CUSTOMER_REQUEST / ADMIN_DIRECT) codes
  if (!isOwnerGlobalLookup && targetDemo && lookup.demoCategory && lookup.demoCategory.toLowerCase() !== 'all') {
    const expectedDemo = adminStore.resolveDemoBySlug(lookup.demoCategory);
    const match =
      (expectedDemo && expectedDemo.id === targetDemo.id) ||
      lookup.demoCategory.trim().toLowerCase() === targetDemo.slug.toLowerCase() ||
      lookup.demoCategory.trim().toLowerCase() === targetDemo.id.toLowerCase();
    if (!match) {
      return res.status(403).json({
        success: false,
        valid: false,
        sourceType: lookupSource,
        scope: lookupScope,
        errorCode: 'wrong_demo',
        error: `Kode ini terikat pada produk "${lookup.demoCategoryLabel || lookup.demoCategory}", bukan ${targetDemo.name}.`,
      });
    }
  }

  // Record read-only platform validation audit WITHOUT marking the code single-use or extending expiresAt
  adminStore.recordDemoAccessAuditLog({
    codeRef: normalizedCode,
    accessPath: 'GENERATED',
    customerName: lookup.customerName,
    customerEmail: lookup.customerEmail,
    leadId: lookup.leadId,
    requestId: lookup.demoRequestId,
    demoId: targetDemo?.id,
    demoSlug: targetDemo?.slug || (isOwnerGlobalLookup ? 'all' : lookup.demoCategory),
    verificationStatus: 'GRANTED',
    reason: `validate_${platform}_ok`,
  });

  const resolvedDemo =
    targetDemo || (!isOwnerGlobalLookup && lookup.demoCategory ? adminStore.resolveDemoBySlug(lookup.demoCategory) : undefined);
  return res.status(200).json({
    success: true,
    valid: true,
    status: 'ACTIVE',
    sourceType: lookupSource,
    scope: lookupScope,
    platform,
    multiUse: true,
    code: lookup.code,
    demoId: resolvedDemo?.id || null,
    demoSlug: resolvedDemo?.slug || (isOwnerGlobalLookup ? 'all' : lookup.demoCategory || null),
    demoName: resolvedDemo?.name || (isOwnerGlobalLookup ? 'Semua Produk Demo (Global)' : lookup.demoCategoryLabel || null),
    expiresAt: effectiveExpiresIso,
    remainingMs: Number.isFinite(effectiveExpiresMs) ? Math.max(0, effectiveExpiresMs - Date.now()) : null,
    serverTimeUtc: new Date().toISOString(),
  });
});

app.post(
  '/api/owner-demo-codes/verify',
  attachOwnerDemoRequestId,
  async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const requestId = String((req as any).ownerDemoRequestId || '');
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (!verifySameOriginCsrf(req)) {
        return res.status(403).json({
          success: false,
          requestId,
          code: 'CSRF_REJECTED',
          error: 'Permintaan ditolak oleh verifikasi keamanan origin.',
        });
      }

      const loginLimit = checkLoginRateLimit(req);
      if (!loginLimit.allowed) {
        res.setHeader('Retry-After', String(loginLimit.retryAfterSec || 60));
        return res.status(429).json({
          success: false,
          requestId,
          code: 'VERIFY_RATE_LIMITED',
          retryAfterSec: loginLimit.retryAfterSec,
          error: `Terlalu banyak percobaan verifikasi. Silakan coba lagi dalam ${loginLimit.retryAfterSec} detik.`,
        });
      }

      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          requestId,
          code: 'VALIDATION_ERROR',
          error: 'Email dan password akun Admin terdaftar wajib diisi.',
        });
      }

      // Verify against existing Admin authentication & authorization system (NO additional PIN required)
      const loginResult = await verifyAdminLogin(email, password, req);
      if (!loginResult.success || !loginResult.token || !loginResult.user) {
        return res.status(loginResult.statusCode || 401).json({
          success: false,
          requestId,
          code: loginResult.code || 'INVALID_CREDENTIALS',
          error: loginResult.error || 'Email atau password Admin tidak valid.',
        });
      }

      if (!isAuthorizedQuickDemoAdmin(loginResult.user)) {
        await revokeAdminSessionByToken(loginResult.token, 'unauthorized_quick_demo_role').catch(
          () => undefined
        );
        return res.status(403).json({
          success: false,
          requestId,
          code: 'UNAUTHORIZED_ADMIN_EMAIL',
          error: 'Akun ini tidak memiliki izin Admin untuk menghasilkan kode demo cepat.',
        });
      }

      resetLoginRateLimit(req);
      setAdminSessionCookie(req, res, loginResult.token);

      const expiresAtIso =
        loginResult.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const remainingSec = Math.max(
        0,
        Math.floor((Date.parse(expiresAtIso) - Date.now()) / 1000)
      );

      return res.status(200).json({
        success: true,
        requestId,
        verified: true,
        token: loginResult.token,
        session: {
          email: loginResult.user.email,
          name: loginResult.user.name,
          role: loginResult.user.role,
          expiresAt: expiresAtIso,
          remainingSec,
        },
      });
    } catch (err: any) {
      const classified = classifyPostgresError(err);
      console.error('[OwnerDemoAuth POST /verify] Failure:', {
        requestId,
        stage: 'verify_admin_login',
        errorCode: classified.errorCode,
        httpStatus: classified.httpStatus,
        pgCode: classified.pgCode,
        durationMs: Date.now() - startedAt,
        poolStats: getPoolDiagnostics(),
        detail: classified.technicalDetail,
      });
      return res.status(classified.httpStatus).json({
        success: false,
        requestId,
        code: classified.errorCode,
        error: 'Terjadi gangguan pada server saat memverifikasi akun Admin. Silakan coba lagi.',
      });
    }
  }
);

app.post(
  '/api/owner-demo-codes/logout',
  attachOwnerDemoRequestId,
  async (req: Request, res: Response) => {
    const requestId = String((req as any).ownerDemoRequestId || '');
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (!verifySameOriginCsrf(req)) {
        return res.status(403).json({
          success: false,
          requestId,
          code: 'CSRF_REJECTED',
          error: 'Permintaan ditolak oleh verifikasi keamanan origin.',
        });
      }

      const activeToken = extractAdminSessionToken(req);
      if (activeToken?.token) {
        await revokeAdminSessionByToken(activeToken.token, 'quick_demo_logout').catch(() => undefined);
      }
      clearAdminSessionCookie(req, res);
      return res.status(200).json({
        success: true,
        requestId,
      });
    } catch {
      clearAdminSessionCookie(req, res);
      return res.status(200).json({ success: true, requestId });
    }
  }
);

app.get(
  '/api/owner-demo-codes',
  attachOwnerDemoRequestId,
  requireAdminAuth,
  requireQuickDemoAdmin,
  async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const requestId = String((req as any).ownerDemoRequestId || '');
    const adminUser = (req as any).adminUser as { email: string; name: string; role: string; exp: number };
    const sessionMeta = {
      email: adminUser.email,
      name: adminUser.name,
      role: adminUser.role,
      expiresAt: new Date(adminUser.exp).toISOString(),
      remainingSec: Math.max(0, Math.floor((adminUser.exp - Date.now()) / 1000)),
    };
    try {
      const rate = checkPublicFormRateLimit(
        req,
        process.env.NODE_ENV === 'test' ? 120 : 60,
        5 * 60 * 1000
      );
      if (!rate.allowed) {
        return res.status(429).json({
          success: false,
          requestId,
          code: 'RATE_LIMITED',
          retryAfterSec: rate.retryAfterSec,
          error: `Terlalu banyak permintaan memuat daftar kode. Coba lagi dalam ${rate.retryAfterSec} detik.`,
        });
      }

      const codes = await adminStore.listOwnerDemoCodesAsync();
      return res.status(200).json({
        success: true,
        requestId,
        session: sessionMeta,
        data: {
          codes,
          totalActive: codes.filter((c) => c.status === 'ACTIVE').length,
          totalUsed: codes.filter((c) => c.status === 'USED').length,
          totalRevoked: codes.filter((c) => c.status === 'REVOKED').length,
        },
      });
    } catch (err: any) {
      const classified = classifyPostgresError(err);
      console.error('[OwnerDemoCodes GET] Failure:', {
        requestId,
        stage: err?.ownerDemoStage || 'list_owner_demo_codes',
        errorCode: classified.errorCode,
        httpStatus: classified.httpStatus,
        pgCode: classified.pgCode,
        pgSeverity: err?.severity || null,
        pgTable: err?.table || null,
        pgConstraint: err?.constraint || null,
        errName: err?.name || null,
        durationMs: Date.now() - startedAt,
        isServerless: isServerlessRuntime(),
        isPostgresConfigured,
        poolStats: getPoolDiagnostics(),
        detail: classified.technicalDetail,
      });
      return res.status(classified.httpStatus).json({
        success: false,
        requestId,
        code: classified.errorCode,
        error:
          classified.errorCode === 'DB_TIMEOUT'
            ? 'Permintaan memuat daftar kode demo terlalu lama. Silakan coba lagi.'
            : classified.errorCode === 'DB_UNAVAILABLE'
              ? 'Koneksi database sedang terganggu saat memuat daftar kode demo. Silakan coba lagi.'
              : 'Gagal memuat daftar kode demo. Silakan coba lagi.',
      });
    }
  }
);

app.post(
  '/api/owner-demo-codes/generate',
  attachOwnerDemoRequestId,
  requireAdminAuth,
  requireQuickDemoAdmin,
  async (req: Request, res: Response) => {
    const startedAt = Number((req as any).ownerDemoStartedAt || Date.now());
    const requestId = String((req as any).ownerDemoRequestId || '');
    const logStage = (req as any).ownerDemoLogStage as
      | ((stage: string, meta?: Record<string, unknown>) => void)
      | undefined;
    const getLastStage = (req as any).getOwnerDemoLastStage as (() => string) | undefined;
    try {
      const rate = checkPublicFormRateLimit(
        req,
        process.env.NODE_ENV === 'test' ? 80 : 40,
        5 * 60 * 1000
      );
      if (!rate.allowed) {
        return res.status(429).json({
          success: false,
          requestId,
          code: 'RATE_LIMITED',
          retryAfterSec: rate.retryAfterSec,
          error: `Terlalu banyak permintaan pembuatan kode. Coba lagi dalam ${rate.retryAfterSec} detik.`,
        });
      }

      const verifiedAdmin = (req as any).adminUser as
        | { email: string; name: string; role: string }
        | undefined;
      if (!verifiedAdmin || !verifiedAdmin.email) {
        return res.status(401).json({
          success: false,
          requestId,
          code: 'ADMIN_AUTH_REQUIRED',
          error: 'Sesi Admin terdaftar diperlukan untuk menghasilkan kode demo.',
        });
      }

      // Optional prospect metadata — quick codes never require prospect form or demo category binding
      const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';
      const customerEmail = typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim() : '';
      const customerWhatsapp =
        typeof req.body?.customerWhatsapp === 'string' ? req.body.customerWhatsapp.trim() : '';
      const customerBusiness =
        typeof req.body?.customerBusiness === 'string' ? req.body.customerBusiness.trim() : '';
      const expiresInDaysRaw =
        typeof req.body?.expiresInDays === 'number'
          ? req.body.expiresInDays
          : typeof req.body?.expiresInDays === 'string' && req.body.expiresInDays.trim()
            ? Number(req.body.expiresInDays)
            : undefined;

      const rawIdempotencyKey =
        (typeof req.headers['x-idempotency-key'] === 'string' && req.headers['x-idempotency-key'].trim()) ||
        (typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()) ||
        '';
      const idempotencyKey = rawIdempotencyKey
        ? rawIdempotencyKey.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 128)
        : undefined;

      // STRICT MASTER RULE: Hidden trigger only opens the modal. Only authenticated Super Admin/Owner reaches here.
      // Generates a global OWNER_GENERATED presentation code: format SDI + 6 digits, valid max 3 hours, all demo products.
      const result = await adminStore.generateOwnerDemoCode({
        ownerEmail: verifiedAdmin.email,
        ownerName: verifiedAdmin.name,
        customerName: customerName || undefined,
        customerEmail: customerEmail || undefined,
        customerWhatsapp: customerWhatsapp || undefined,
        customerBusiness: customerBusiness || undefined,
        isOwnerPresentation: true,
        idempotencyKey,
        requestId,
        onStage: logStage,
      });

      if (!result.success || !result.record) {
        const dbIdentity = getDatabaseIdentityDiagnostics();
        const dbHealth = getOwnerDemoDbHealthState();
        const failureReason = result.errorCode || 'INSERT_FAILED';
        console.warn('[OwnerDemoCode GENERATE] Rejected:', {
          timestamp: new Date().toISOString(),
          requestId,
          operation: 'OWNER_DEMO_CODE_GENERATE',
          codeRef: null,
          dbConnected: dbHealth.dbConnected,
          tableExists: dbHealth.tableExists,
          dbInsertSuccess: false,
          dbLookupFound: false,
          storageMode: dbIdentity.storageMode,
          environment: dbIdentity.environment,
          targetDemoSlug: null,
          httpStatus: result.statusCode || 409,
          failureReason,
          durationMs: Date.now() - startedAt,
          codeStatus: null,
          demoCategory: null,
          storage: dbIdentity,
        });
        return res.status(result.statusCode || 409).json({
          success: false,
          requestId,
          code: result.errorCode || 'GENERATE_FAILED',
          failureReason,
          error: result.error || 'Gagal menghasilkan kode demo baru.',
        });
      }

      const durationMs = Date.now() - startedAt;
      const dbIdentity = getDatabaseIdentityDiagnostics();
      const dbHealth = getOwnerDemoDbHealthState();
      console.info('[OwnerDemoCode GENERATE] Saved:', {
        timestamp: new Date().toISOString(),
        requestId,
        operation: 'OWNER_DEMO_CODE_GENERATE',
        codeRef: result.record.code,
        dbConnected: dbHealth.dbConnected,
        tableExists: dbHealth.tableExists,
        dbInsertSuccess: true,
        dbLookupFound: true,
        storageMode: dbIdentity.storageMode,
        environment: dbIdentity.environment,
        targetDemoSlug: null,
        httpStatus: result.idempotentReplay ? 200 : 201,
        idempotentReplay: Boolean(result.idempotentReplay),
        failureReason: null,
        durationMs,
        codeStatus: result.record.status,
        demoCategory: null,
        storage: dbIdentity,
      });
      if (durationMs > 2000) {
        console.warn('[OwnerDemoCodes POST /generate] Slow execution:', {
          requestId,
          durationMs,
          poolStats: getPoolDiagnostics(),
        });
      }

      if (result.idempotentReplay) {
        res.setHeader('X-Idempotent-Replay', 'true');
      }
      logStage?.('RESPONSE_SENT', {
        httpStatus: result.idempotentReplay ? 200 : 201,
        idempotentReplay: Boolean(result.idempotentReplay),
        codeRef: result.record.code,
      });
      return res.status(result.idempotentReplay ? 200 : 201).json({
        success: true,
        requestId,
        idempotentReplay: Boolean(result.idempotentReplay),
        data: result.record,
      });
    } catch (err: any) {
      const classified = classifyPostgresError(err);
      const dbIdentity = getDatabaseIdentityDiagnostics();
      const dbHealth = getOwnerDemoDbHealthState();
      const lastCompletedStage = getLastStage ? getLastStage() : 'REQUEST_RECEIVED';
      const failedStage = String(err?.ownerDemoStage || lastCompletedStage || 'CODE_GENERATION_STARTED');
      console.error('[OwnerDemoCode GENERATE] Failure:', {
        timestamp: new Date().toISOString(),
        requestId,
        operation: 'OWNER_DEMO_CODE_GENERATE',
        codeRef: null,
        lastCompletedStage,
        failedStage,
        dbConnected: dbHealth.dbConnected,
        tableExists: dbHealth.tableExists,
        dbInsertSuccess: false,
        dbLookupFound: false,
        storageMode: dbIdentity.storageMode,
        environment: dbIdentity.environment,
        targetDemoSlug: null,
        httpStatus: classified.httpStatus,
        failureReason: classified.failureReason,
        durationMs: Date.now() - startedAt,
        errorCode: classified.errorCode,
        pgCode: classified.pgCode,
        pgSeverity: err?.severity || null,
        pgTable: err?.table || null,
        pgConstraint: err?.constraint || null,
        errName: err?.name || null,
        storage: dbIdentity,
        poolStats: getPoolDiagnostics(),
        detail: classified.technicalDetail,
      });
      return res.status(classified.httpStatus).json({
        success: false,
        requestId,
        lastCompletedStage,
        failedStage,
        code: classified.errorCode,
        failureReason: classified.failureReason,
        error: classified.publicMessage,
      });
    }
  }
);

app.post(
  '/api/owner-demo-codes/:code/revoke',
  attachOwnerDemoRequestId,
  requireAdminAuth,
  requireQuickDemoAdmin,
  async (req: Request, res: Response) => {
    const requestId = String((req as any).ownerDemoRequestId || '');
    try {
      const verifiedAdmin = (req as any).adminUser as
        | { email: string; name: string; role: string }
        | undefined;
      if (!verifiedAdmin?.email) {
        return res.status(401).json({
          success: false,
          requestId,
          error: 'Sesi Admin terdaftar diperlukan.',
        });
      }
      const codeParam = decodeURIComponent(String(req.params.code || '')).trim();
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : undefined;
      const result = await adminStore.revokeOwnerDemoCode({
        code: codeParam,
        actorEmail: verifiedAdmin.email,
        actorName: verifiedAdmin.name,
        reason,
      });
      if (!result.success || !result.record) {
        return res.status(result.statusCode || 404).json({
          success: false,
          requestId,
          error: result.error || 'Kode demo tidak ditemukan.',
        });
      }
      return res.status(200).json({
        success: true,
        requestId,
        data: result.record,
      });
    } catch (err: any) {
      const classified = classifyPostgresError(err);
      return res.status(classified.httpStatus).json({
        success: false,
        requestId,
        error: classified.publicMessage,
      });
    }
  }
);

app.post(
  '/api/admin/owner-demo-codes/:code/revoke',
  requireAdminAuth,
  requireSuperAdmin,
  async (req: Request, res: Response) => {
    try {
      const adminUser = (req as any).adminUser as { email?: string; name?: string } | undefined;
      const codeParam = decodeURIComponent(String(req.params.code || '')).trim();
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : undefined;
      const result = await adminStore.revokeOwnerDemoCode({
        code: codeParam,
        actorEmail: adminUser?.email || 'admin@smarttech.id',
        actorName: adminUser?.name || 'Admin',
        reason,
      });
      if (!result.success || !result.record) {
        return res.status(result.statusCode || 404).json({
          success: false,
          error: result.error || 'Kode demo tidak ditemukan.',
        });
      }
      return res.status(200).json({
        success: true,
        data: result.record,
      });
    } catch (err: any) {
      const classified = classifyPostgresError(err);
      return res.status(classified.httpStatus).json({
        success: false,
        error: classified.publicMessage,
      });
    }
  }
);

// Returning prospect status check (NEVER bypasses code redemption; cross-device safe without tokens in URLs)
app.post('/api/demo-access/check-status', async (req: Request, res: Response) => {
  try {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 120 : 25, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: 'Terlalu banyak permintaan pengecekan status. Coba beberapa saat lagi.',
    });
  }

  const slugRaw = typeof req.body?.slug === 'string' ? req.body.slug.trim() : '';
  const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

  if (!slugRaw || !requestId || !email || !isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      error: 'ID Pengajuan dan Email bisnis wajib diisi dengan format yang valid.',
    });
  }

  const demo = adminStore.resolveDemoBySlug(slugRaw);
  if (!demo) {
    return res.status(404).json({ success: false, error: 'Demo tidak ditemukan.' });
  }

  // Fast indexed single-row lookup (hydrates request from PG by primary key if needed)
  await adminStore.verifyDemoGrantAccessFast({
    requestId: requestId.toUpperCase(),
    canonicalSlug: demo.slug,
  });

  const reg = adminStore.findDemoRequestByIdAndEmail(requestId, email, demo.slug);
  if (!reg) {
    return res.status(404).json({
      success: false,
      error: 'Pengajuan tidak ditemukan. Periksa kembali ID Pengajuan dan Email yang Anda gunakan.',
    });
  }

  const evalRes = adminStore.evaluateDemoGrantStatus(reg);

  // STRICT RULE: Checking status by requestId + email is strictly READ-ONLY.
  // It NEVER issues a st_demo_access session cookie and NEVER returns granted: true.
  // Customers must always enter their demo access code manually via /api/demo-access/redeem.
  if (
    evalRes.approvalStatus === 'Approved' &&
    (evalRes.accessStatus === 'Active' ||
      evalRes.accessStatus === 'Expiring Soon' ||
      evalRes.accessStatus === 'Extended')
  ) {
    return res.json({
      success: true,
      granted: false,
      accessState: 'Awaiting Redemption',
      approvalStatus: evalRes.approvalStatus,
      codeStatus: evalRes.codeStatus,
      accessStatus: evalRes.accessStatus,
      requestInfo: {
        requestId: reg.id,
        demoName: reg.demoName,
        demoSlug: reg.demoSlug,
        approvalStatus: evalRes.approvalStatus,
        codeStatus: evalRes.codeStatus,
        accessStatus: evalRes.accessStatus,
        submittedAt: reg.registeredAt,
        approvedAt: reg.approvedAt,
        fullName: reg.fullName,
        businessName: reg.businessName,
        customerNotificationMessage:
          'Kode akses untuk pengajuan ini sudah diaktifkan sebelumnya. Silakan gunakan sesi browser yang sudah terverifikasi atau hubungi tim SmartTech untuk kode demo baru.',
        customerNotificationStatus: reg.customerNotification?.status || 'recorded_in_system',
      },
      demo: serializePublicDemoPreview(demo),
    });
  }

  if (evalRes.accessStatus === 'Awaiting Redemption') {
    return res.json({
      success: true,
      granted: false,
      accessState: 'Awaiting Redemption',
      approvalStatus: 'Approved',
      codeStatus: evalRes.codeStatus,
      accessStatus: 'Awaiting Redemption',
      requestInfo: {
        requestId: reg.id,
        demoName: reg.demoName,
        demoSlug: reg.demoSlug,
        approvalStatus: 'Approved',
        codeStatus: evalRes.codeStatus,
        accessStatus: 'Awaiting Redemption',
        codeIssuedAt: reg.codeIssuedAt,
        codeExpiresAt: reg.codeExpiresAt,
        submittedAt: reg.registeredAt,
        approvedAt: reg.approvedAt,
        fullName: reg.fullName,
        businessName: reg.businessName,
        customerNotificationMessage: AWAITING_REDEMPTION_PUBLIC_MESSAGE,
        customerNotificationStatus: reg.customerNotification?.status || 'recorded_in_system',
      },
      demo: serializePublicDemoPreview(demo),
    });
  }

  if (evalRes.approvalStatus === 'Pending Approval' || evalRes.approvalStatus === 'Under Review') {
    return res.json({
      success: true,
      granted: false,
      accessState: evalRes.approvalStatus,
      approvalStatus: evalRes.approvalStatus,
      codeStatus: evalRes.codeStatus,
      accessStatus: 'Not Granted',
      requestInfo: {
        requestId: reg.id,
        demoName: reg.demoName,
        demoSlug: reg.demoSlug,
        approvalStatus: evalRes.approvalStatus,
        codeStatus: evalRes.codeStatus,
        accessStatus: 'Not Granted',
        submittedAt: reg.registeredAt,
        fullName: reg.fullName,
        businessName: reg.businessName,
        customerNotificationMessage: PENDING_APPROVAL_PUBLIC_MESSAGE,
        customerNotificationStatus: reg.customerNotification?.status || 'recorded_in_system',
      },
      demo: serializePublicDemoPreview(demo),
    });
  }

  if (evalRes.approvalStatus === 'Rejected') {
    return res.json({
      success: true,
      granted: false,
      accessState: 'Rejected',
      approvalStatus: 'Rejected',
      codeStatus: evalRes.codeStatus,
      accessStatus: 'Not Granted',
      requestInfo: {
        requestId: reg.id,
        demoName: reg.demoName,
        demoSlug: reg.demoSlug,
        approvalStatus: 'Rejected',
        codeStatus: evalRes.codeStatus,
        accessStatus: 'Not Granted',
        submittedAt: reg.registeredAt,
        rejectedAt: reg.rejectedAt,
        rejectionReason: reg.rejectionReason,
        fullName: reg.fullName,
        businessName: reg.businessName,
        customerNotificationMessage:
          'Terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo Anda belum dapat kami setujui. Silakan hubungi tim kami jika ingin mendapatkan informasi lebih lanjut.',
        customerNotificationStatus: reg.customerNotification?.status || 'recorded_in_system',
      },
      demo: serializePublicDemoPreview(demo),
    });
  }

  return res.json({
    success: true,
    granted: false,
    accessState: evalRes.accessStatus,
    approvalStatus: evalRes.approvalStatus,
    codeStatus: evalRes.codeStatus,
    accessStatus: evalRes.accessStatus,
    expiredInfo: {
      requestId: reg.id,
      demoName: reg.demoName,
      demoSlug: reg.demoSlug,
      grantedAt: reg.demoAccessStartedAt || reg.grantedAt,
      expiresAt: reg.expiresAt,
      fullName: reg.fullName,
      businessName: reg.businessName,
    },
    demo: serializePublicDemoPreview(demo),
  });
  } catch (err: any) {
    console.error('[DemoAccessAPI /check-status] Error:', err?.message || err);
    return res.status(503).json({
      success: false,
      granted: false,
      errorCode: 'server_error',
      error: 'Terjadi gangguan pada server saat memeriksa status pengajuan demo. Silakan coba lagi.',
    });
  }
});

app.post('/api/privacy/data-deletion', (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, process.env.NODE_ENV === 'test' ? 40 : 8, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.',
    });
  }

  const { email, whatsapp, reason, _hp } = req.body || {};
  if (_hp && String(_hp).trim()) {
    return res.status(400).json({ success: false, error: 'Permintaan tidak valid.' });
  }
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanEmail || !isValidEmail(cleanEmail)) {
    return res.status(400).json({
      success: false,
      error: 'Masukkan alamat email yang valid untuk verifikasi permintaan penghapusan data.',
    });
  }

  const { cleaned: cleanWa } = normalizePhoneInput(whatsapp);
  const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, 600) : undefined;

  const created = adminStore.createDataDeletionRequest({
    email: cleanEmail,
    whatsapp: cleanWa || undefined,
    reason: cleanReason,
  });

  return res.status(201).json({
    success: true,
    message: 'Permintaan penghapusan data Anda telah tercatat. Tim privasi Smart Tech Digital Indonesia akan memprosesnya maksimal 7 hari kerja.',
    data: {
      id: created.id,
      status: created.status,
      requestedAt: created.requestedAt,
    },
  });
});

// Protected: Public GET /api/leads is strictly restricted to authenticated admins with CRM read access
app.get('/api/leads', requireAdminAuth, requirePermission('crm.view'), (_req: Request, res: Response) => {
  const list = adminStore.getAllLeads();
  res.json({ success: true, brand: 'Smart Tech', total: list.length, leads: list });
});

// ============================================================================
// 7.5 ADMIN LEADS, ANALYTICS, FOLLOW-UP & NOTIFICATIONS ENDPOINTS (Protected)
// ============================================================================
app.get('/api/admin/leads/analytics', (req: Request, res: Response) => {
  const from = typeof req.query.from === 'string' && req.query.from.trim() ? req.query.from.trim() : undefined;
  const to = typeof req.query.to === 'string' && req.query.to.trim() ? req.query.to.trim() : undefined;
  const analytics = adminStore.getLeadAnalytics(from, to);
  res.json({ success: true, data: analytics });
});

app.get('/api/admin/notifications', (req: Request, res: Response) => {
  adminStore.syncDemoExpirationNotifications();
  const rawLimit = Number(req.query.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 25;
  const list = adminStore.getNotifications(limit);
  const unreadCount = list.filter(n => !n.read).length;
  const pendingDemoApprovalsCount = adminStore.getPendingDemoApprovalsCount();
  res.json({ success: true, unreadCount, pendingDemoApprovalsCount, data: list });
});

app.post('/api/admin/notifications/mark-read', (req: Request, res: Response) => {
  const { id, all } = req.body || {};
  if (all) {
    const count = adminStore.markAllNotificationsRead();
    return res.json({ success: true, markedCount: count });
  }
  if (id && typeof id === 'string') {
    const ok = adminStore.markNotificationRead(id);
    if (!ok) return res.status(404).json({ success: false, error: 'Notifikasi tidak ditemukan' });
    return res.json({ success: true });
  }
  return res.status(400).json({ success: false, error: 'Parameter id atau all diperlukan' });
});

// Dedicated Demo-Only Notifications Endpoint (strictly new customer demo requests only)
app.get('/api/admin/demo-notifications', async (req: Request, res: Response) => {
  if (!(req as any).__pgSynced) {
    await adminStore.syncFromPostgresIfStale();
  }
  const rawLimit = Number(req.query.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 50;
  const list = adminStore.getDemoOnlyNotifications(limit);
  const unreadCount = adminStore.getDemoOnlyUnreadCount();
  const pendingCount = adminStore.getPendingDemoApprovalsCount();
  return res.json({ success: true, unreadCount, pendingCount, data: list });
});

app.post('/api/admin/demo-notifications/mark-read', async (req: Request, res: Response) => {
  const { id, all } = req.body || {};
  if (all) {
    const markedCount = adminStore.markDemoNotificationsRead();
    await adminStore.flushToStorage();
    return res.json({
      success: true,
      markedCount,
      unreadCount: adminStore.getDemoOnlyUnreadCount(),
    });
  }
  if (id && typeof id === 'string') {
    if (!adminStore.hasDemoNotification(id)) {
      return res.status(404).json({ success: false, error: 'Notifikasi demo request tidak ditemukan.' });
    }
    const markedCount = adminStore.markDemoNotificationsRead(id);
    await adminStore.flushToStorage();
    return res.json({
      success: true,
      markedCount,
      unreadCount: adminStore.getDemoOnlyUnreadCount(),
    });
  }
  return res.status(400).json({ success: false, error: 'Parameter id atau all diperlukan.' });
});

// Admin Leads Endpoints (Protected by global requireAdminAuth middleware)
app.get('/api/admin/leads', async (req: Request, res: Response) => {
  if (!(req as any).__pgSynced) {
    await adminStore.syncFromPostgresIfStale();
  }
  await adminStore.reconcileLeadsFromPostgres();
  const { search, status, marketing, source, service, dateFrom, dateTo, from, to, formType } = req.query;
  const list = adminStore.getAllLeads({
    search: typeof search === 'string' ? search : undefined,
    status: typeof status === 'string' ? status : undefined,
    marketing: typeof marketing === 'string' ? marketing : undefined,
    source: typeof source === 'string' ? source : undefined,
    service: typeof service === 'string' ? service : undefined,
    dateFrom: typeof (dateFrom || from) === 'string' ? String(dateFrom || from) : undefined,
    dateTo: typeof (dateTo || to) === 'string' ? String(dateTo || to) : undefined,
    formType: typeof formType === 'string' ? formType : undefined,
  });
  const uncontactedSet = new Set(['New Lead', 'New Demo Request', 'Uncontacted', 'Baru', 'Belum Dihubungi']);
  const realList = list.filter((l) => !isSampleContohLead(l));
  const sampleCount = list.length - realList.length;
  const uncontacted = realList.filter((l) => uncontactedSet.has(l.status)).length;
  res.json({
    success: true,
    total: realList.length,
    sampleCount,
    uncontacted,
    filters: adminStore.getLeadFilterOptions(),
    data: list,
  });
});

// Admin CRM Leads CSV Export (Protected by global requireAdminAuth — MUST be before /api/admin/leads/:id)
app.get('/api/admin/leads/export', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  await adminStore.reconcileLeadsFromPostgres();
  const { search, status, marketing, source, service, dateFrom, dateTo, from, to, formType } = req.query;
  const list = adminStore
    .getAllLeads({
      search: typeof search === 'string' ? search : undefined,
      status: typeof status === 'string' ? status : undefined,
      marketing: typeof marketing === 'string' ? marketing : undefined,
      source: typeof source === 'string' ? source : undefined,
      service: typeof service === 'string' ? service : undefined,
      dateFrom: typeof (dateFrom || from) === 'string' ? String(dateFrom || from) : undefined,
      dateTo: typeof (dateTo || to) === 'string' ? String(dateTo || to) : undefined,
      formType: typeof formType === 'string' ? formType : undefined,
    })
    .filter((l) => !isSampleContohLead(l));

  const headers = [
    'Lead ID',
    'Tanggal Masuk',
    'Nama Lengkap',
    'Email',
    'WhatsApp / Telepon',
    'Perusahaan',
    'Kategori Bisnis',
    'Layanan Diminati',
    'Jenis Permintaan',
    'Pesan / Kebutuhan',
    'Sumber Leads',
    'Halaman Asal',
    'Status Follow-up',
    'PIC Sales',
    'Jadwal Follow-up',
    'Catatan Terakhir',
  ];

  const rows = list.map((l) => {
    const latestNote = Array.isArray(l.notes) && l.notes.length > 0
      ? `[${l.notes[0].type} - ${l.notes[0].author}] ${l.notes[0].content}`
      : '';
    return [
      l.id,
      l.createdAt,
      l.name,
      l.email || '',
      l.whatsapp || l.phone || '',
      l.company || '',
      l.industry || '',
      l.serviceInterest || '',
      l.requestType || '',
      l.description || '',
      l.source || '',
      l.sourcePage || l.landingPage || '',
      l.status || '',
      l.assignedMarketing || '',
      l.nextFollowUpDate || '',
      latestNote,
    ]
      .map(csvEscapeCell)
      .join(',');
  });

  const csvBody = '\uFEFF' + [headers.map(csvEscapeCell).join(','), ...rows].join('\r\n');
  const todayStr = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="smarttech-crm-leads-${todayStr}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(csvBody);
});

// Super Admin CRM Lead Cleanup Audit (Dry-Run) — MUST be before /api/admin/leads/:id
app.get('/api/admin/leads/cleanup-audit', requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const actor = ((req as any).adminUser?.email || 'SUPER_ADMIN') as string;
    if (pool) {
      const report = await runPostgresLeadCleanup(pool, { dryRun: true, actor });
      return res.json({ success: true, data: report });
    }
    const dataDirPath = process.env.SMARTTECH_DATA_DIR
      ? path.resolve(process.env.SMARTTECH_DATA_DIR)
      : path.resolve(process.cwd(), 'data');
    const storeFilePath = path.join(dataDirPath, 'admin_store.json');
    const backupDirPath = path.join(dataDirPath, 'backups');
    const report = runLocalJsonLeadCleanup({
      storeFilePath,
      backupDirPath,
      dryRun: true,
      actor,
    });
    return res.json({ success: true, data: report });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Gagal menjalankan audit pembersihan CRM Leads.',
    });
  }
});

// Super Admin CRM Lead Cleanup Execute (Transactional Backup + Exact Proven Dummy IDs Only)
app.post('/api/admin/leads/cleanup-execute', requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    if (!verifyAdminCsrf(req)) {
      return res.status(403).json({ success: false, error: 'CSRF validation failed.' });
    }
    if (req.body?.confirm !== true) {
      return res.status(400).json({
        success: false,
        error: 'Konfirmasi eksplisit { "confirm": true } diperlukan untuk mengeksekusi pembersihan CRM Leads.',
      });
    }

    const actor = ((req as any).adminUser?.email || 'SUPER_ADMIN') as string;
    if (pool) {
      const report = await runPostgresLeadCleanup(pool, { dryRun: false, actor });
      if (report.executed) {
        adminStore.applyCleanupResultToMemory({
          deletedLeadIds: report.deletedIds,
          deletedDemoRegistrationIds: report.deletedDemoRegistrationIds,
          deletedDemoSessionIds: report.deletedDemoSessionIds,
          deletedDemoCodeIds: report.deletedDemoCodeIds,
          deletedOwnerDemoCodeIds: report.deletedOwnerDemoCodeIds,
          sampleLead: report.sampleLead,
        });
        await adminStore.syncFromPostgresIfStale(true);
      }
      adminStore.logActivity(
        actor,
        'Lead',
        'Cleanup Total CRM Leads & Demo Data',
        `PostgreSQL cleanup (${report.backupId || 'no-op'}): ${report.provenDummyDeleted} dummy leads, ${report.deletedDemoRegistrationIds.length} dummy demo regs, ${report.deletedDemoSessionIds.length} dummy sessions dihapus. Real leads dipertahankan: ${report.realCustomerKept}, Uncertain: ${report.uncertainKept}, Sample CONTOH: ${report.sampleLeadId}.`
      );
      return res.json({ success: true, data: report });
    }

    const dataDirPath = process.env.SMARTTECH_DATA_DIR
      ? path.resolve(process.env.SMARTTECH_DATA_DIR)
      : path.resolve(process.cwd(), 'data');
    const storeFilePath = path.join(dataDirPath, 'admin_store.json');
    const backupDirPath = path.join(dataDirPath, 'backups');
    const report = runLocalJsonLeadCleanup({
      storeFilePath,
      backupDirPath,
      dryRun: false,
      actor,
    });
    if (report.executed) {
      adminStore.applyCleanupResultToMemory({
        deletedLeadIds: report.deletedIds,
        deletedDemoRegistrationIds: report.deletedDemoRegistrationIds,
        deletedDemoSessionIds: report.deletedDemoSessionIds,
        deletedDemoCodeIds: report.deletedDemoCodeIds,
        deletedOwnerDemoCodeIds: report.deletedOwnerDemoCodeIds,
        sampleLead: report.sampleLead,
      });
    }
    const postAudit = auditCrmLeads(adminStore.getAllLeads());
    adminStore.logActivity(
      actor,
      'Lead',
      'Cleanup Total CRM Leads & Demo Data',
      `Local store cleanup (${report.backupId || 'no-op'}): ${report.provenDummyDeleted} dummy leads, ${report.deletedDemoRegistrationIds.length} dummy demo regs, ${report.deletedDemoSessionIds.length} dummy sessions dihapus. Real leads dipertahankan: ${postAudit.realCustomerCount}, Sample CONTOH: ${report.sampleLeadId}.`
    );
    return res.json({ success: true, data: report });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Gagal mengeksekusi pembersihan CRM Leads.',
    });
  }
});

app.get('/api/admin/leads/:id', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  await adminStore.reconcileLeadsFromPostgres();
  const lead = adminStore.getLeadById(req.params.id as string);
  if (!lead) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  const demoData = adminStore.getDemoLeadsData();
  const linkedRegs = (demoData.registrations || [])
    .filter((r) => r.leadId === lead.id)
    .sort((a, b) => new Date(b.registeredAt || 0).getTime() - new Date(a.registeredAt || 0).getTime());
  const latestReg = linkedRegs[0];
  const enrichedLead = latestReg
    ? {
        ...lead,
        demoId: lead.demoId || latestReg.demoId,
        demoName: lead.demoName || latestReg.demoName,
        demoSlug: lead.demoSlug || latestReg.demoSlug,
        demoUrl: lead.demoUrl || latestReg.demoUrl,
        accessStatus: lead.accessStatus || latestReg.accessStatus,
        demoRequestId: latestReg.id,
        demoApprovalStatus: latestReg.approvalStatus,
        demoRequestedAt: latestReg.registeredAt,
      }
    : lead;
  res.json({ success: true, data: enrichedLead });
});

app.post('/api/admin/leads', async (req: Request, res: Response) => {
  const { name, whatsapp, email, phone } = req.body || {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim() : '';
  const { cleaned: cleanWa, digits: waDigits } = normalizePhoneInput(whatsapp || phone);

  if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
    return res.status(400).json({ success: false, error: 'Nama lengkap wajib diisi (2–120 karakter).' });
  }
  if (!cleanWa && !cleanEmail) {
    return res.status(400).json({ success: false, error: 'Minimal satu kontak (WhatsApp atau Email) wajib diisi.' });
  }
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'Format email tidak valid.' });
  }
  if (cleanWa && (waDigits.length < 8 || waDigits.length > 16)) {
    return res.status(400).json({ success: false, error: 'Format nomor WhatsApp tidak valid (8–15 digit).' });
  }

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const lead = adminStore.createLead({
    ...req.body,
    name: cleanName,
    email: cleanEmail,
    whatsapp: cleanWa,
    formType: 'manual',
    source: sanitizeLeadSource(req.body.source || 'Manual'),
    sourcePage: typeof req.body.sourcePage === 'string' ? req.body.sourcePage.trim().slice(0, 300) : '/admin/crm-leads',
    status: req.body.status && VALID_LEAD_STATUSES.has(req.body.status) ? req.body.status : 'New Lead',
  }, actor);
  await adminStore.flushToStorage();
  res.status(201).json({ success: true, message: 'Lead berhasil didaftarkan', data: lead });
});

const handleAdminUpdateLead = async (req: Request, res: Response) => {
  const body = req.body || {};
  if (body.status !== undefined && !VALID_LEAD_STATUSES.has(body.status)) {
    return res.status(400).json({ success: false, error: 'Status lead tidak valid.' });
  }
  if (body.name !== undefined && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 120)) {
    return res.status(400).json({ success: false, error: 'Nama lengkap harus 2–120 karakter.' });
  }
  if (body.email !== undefined && typeof body.email === 'string' && body.email.trim() && !isValidEmail(body.email.trim())) {
    return res.status(400).json({ success: false, error: 'Format email tidak valid.' });
  }
  if (body.whatsapp !== undefined && typeof body.whatsapp === 'string' && body.whatsapp.trim()) {
    const { digits } = normalizePhoneInput(body.whatsapp);
    if (digits.length < 8 || digits.length > 16) {
      return res.status(400).json({ success: false, error: 'Format nomor WhatsApp tidak valid (8–15 digit).' });
    }
  }

  const sanitizedUpdate: Partial<Lead> = {};
  if (typeof body.name === 'string') sanitizedUpdate.name = body.name.trim().slice(0, 120);
  if (typeof body.email === 'string') sanitizedUpdate.email = body.email.trim().slice(0, 160);
  if (typeof body.whatsapp === 'string') sanitizedUpdate.whatsapp = normalizePhoneInput(body.whatsapp).cleaned;
  if (typeof body.phone === 'string') sanitizedUpdate.phone = body.phone.trim().slice(0, 40);
  if (typeof body.company === 'string') sanitizedUpdate.company = body.company.trim().slice(0, 200);
  if (typeof body.industry === 'string') sanitizedUpdate.industry = body.industry.trim().slice(0, 120);
  if (typeof body.serviceInterest === 'string') sanitizedUpdate.serviceInterest = body.serviceInterest.trim().slice(0, 120);
  if (typeof body.requestType === 'string') sanitizedUpdate.requestType = body.requestType.trim().slice(0, 200);
  if (typeof body.description === 'string') sanitizedUpdate.description = body.description.trim().slice(0, 2500);
  if (typeof body.demoId === 'string') sanitizedUpdate.demoId = body.demoId.trim().slice(0, 64);
  if (typeof body.demoName === 'string') sanitizedUpdate.demoName = body.demoName.trim().slice(0, 200);
  if (typeof body.demoSlug === 'string') sanitizedUpdate.demoSlug = body.demoSlug.trim().toLowerCase().slice(0, 128);
  if (typeof body.budget === 'string') sanitizedUpdate.budget = body.budget.trim().slice(0, 80);
  if (typeof body.timeline === 'string') sanitizedUpdate.timeline = body.timeline.trim().slice(0, 80);
  if (typeof body.followUpPreference === 'string') sanitizedUpdate.followUpPreference = body.followUpPreference.trim().slice(0, 120);
  if (typeof body.address === 'string') sanitizedUpdate.address = body.address.trim().slice(0, 300);
  if (typeof body.source === 'string') sanitizedUpdate.source = sanitizeLeadSource(body.source);
  if (typeof body.sourcePage === 'string') sanitizedUpdate.sourcePage = body.sourcePage.trim().slice(0, 300);
  if (typeof body.interestSource === 'string') sanitizedUpdate.interestSource = body.interestSource.trim().slice(0, 250);
  if (body.status) sanitizedUpdate.status = body.status;
  if (typeof body.assignedMarketing === 'string') sanitizedUpdate.assignedMarketing = body.assignedMarketing.trim().slice(0, 120);
  if (typeof body.nextFollowUpDate === 'string') sanitizedUpdate.nextFollowUpDate = body.nextFollowUpDate.trim().slice(0, 64);
  if (typeof body.nextFollowUpTime === 'string') sanitizedUpdate.nextFollowUpTime = body.nextFollowUpTime.trim().slice(0, 32);

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateLead(req.params.id as string, sanitizedUpdate, actor);
  if (!updated) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Data lead berhasil diperbarui', data: updated });
};

app.put('/api/admin/leads/:id', handleAdminUpdateLead);
app.patch('/api/admin/leads/:id', handleAdminUpdateLead);

app.post('/api/admin/leads/:id/notes', async (req: Request, res: Response) => {
  const { author, type, content } = req.body || {};
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ success: false, error: 'Isi catatan tidak boleh kosong.' });
  }
  const allowedNoteTypes = new Set(['Telepon', 'WhatsApp', 'Email', 'Meeting', 'Catatan']);
  const safeType = typeof type === 'string' && allowedNoteTypes.has(type) ? (type as LeadNote['type']) : 'Catatan';
  const actor = (typeof author === 'string' && author.trim()) || (req as any).adminUser?.name || 'Admin';
  const note = adminStore.addLeadNote(req.params.id as string, {
    author: actor.slice(0, 120),
    type: safeType,
    content: content.trim().slice(0, 2000),
  });
  if (!note) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  await adminStore.flushToStorage();
  res.status(201).json({ success: true, message: 'Catatan follow-up berhasil ditambahkan', data: note });
});

app.post('/api/admin/leads/:id/activities', async (req: Request, res: Response) => {
  const { action, note, channel, activityType, actor: bodyActor } = req.body || {};
  if (!action || typeof action !== 'string' || !action.trim()) {
    return res.status(400).json({ success: false, error: 'Judul aktivitas wajib diisi.' });
  }
  const actor = (typeof bodyActor === 'string' && bodyActor.trim()) || (req as any).adminUser?.name || 'Admin';
  const entry = adminStore.addLeadActivity(req.params.id as string, {
    user: actor.slice(0, 120),
    action: action.trim().slice(0, 160),
    note: typeof note === 'string' ? note.trim().slice(0, 2000) : undefined,
    channel: typeof channel === 'string' ? channel.trim().slice(0, 32) : undefined,
    activityType: typeof activityType === 'string' ? (activityType.trim().slice(0, 32) as any) : 'activity',
  });
  if (!entry) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  await adminStore.flushToStorage();
  res.status(201).json({ success: true, message: 'Aktivitas komunikasi berhasil dicatat', data: entry });
});

// ============================================================================
// 7.6 ADMIN DEMO APPROVAL REQUESTS, DEMO LEADS & DEMO MANAGEMENT (Protected)
// ============================================================================
// Demo Leads & Marketing Management endpoints (honest WhatsApp status, scoped summary, staff list)
app.get('/api/admin/marketing-demo/config', (_req: Request, res: Response) => {
  const hasCloudApiEnv = Boolean(
    process.env.WHATSAPP_API_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
  const companyWa = resolveCompanyWhatsAppConfig();
  return res.json({
    success: true,
    data: {
      whatsappMode: hasCloudApiEnv ? 'cloud_api_outbound_only' : 'wa_me_manual',
      sharedInboxConfigured: false,
      incomingWebhookConfigured: false,
      officialCompanyPhone: companyWa.officialCompanyPhone,
      companyWhatsAppConfigured: companyWa.configured,
      ...(companyWa.error ? { companyWhatsAppError: companyWa.error } : {}),
      notice:
        'Sistem saat ini menggunakan tautan manual WhatsApp (wa.me). Integrasi multi-agent shared inbox belum aktif karena provider WhatsApp Business Platform/API dan webhook percakapan belum dikonfigurasi.',
    },
  });
});

app.get('/api/admin/marketing-demo/summary', async (req: Request, res: Response) => {
  if (!(req as any).__pgSynced) {
    await adminStore.syncFromPostgresIfStale();
  }
  const adminUser = (req as any).adminUser as {
    userId?: string;
    email?: string;
    role?: StaffRole;
  };
  const summary = adminStore.getMarketingDemoSummary(adminUser || {});
  return res.json({ success: true, data: summary });
});

app.get('/api/admin/marketing-demo/staff', requireSuperAdmin, (_req: Request, res: Response) => {
  return res.json({
    success: true,
    data: adminStore.getMarketingStaffList(),
  });
});

app.get('/api/admin/demo-approvals', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  const forceRefresh = req.query.refresh === '1';
  if (forceRefresh || !(req as any).__pgSynced) {
    await adminStore.syncFromPostgresIfStale(forceRefresh);
  }
  await adminStore.reconcileLeadsFromPostgres(forceRefresh);
  await adminStore.reconcileDemoRequestsFromPostgres();
  const adminUser = (req as any).adminUser as {
    userId?: string;
    email?: string;
    name?: string;
    role?: StaffRole;
  } | undefined;
  const isMarketing = adminUser?.role === 'MARKETING';
  const {
    approvalStatus,
    accessStatus,
    status,
    marketingStatus,
    demoId,
    salesPic,
    dateFrom,
    dateTo,
    search,
    page,
    limit,
    compact,
    includeDetails,
  } = req.query;

  const parsedPage = typeof page === 'string' && page.trim() ? Number(page) : undefined;
  const parsedLimit = typeof limit === 'string' && limit.trim() ? Number(limit) : undefined;
  const useCompact = compact === '1' || includeDetails !== '1';

  const result = adminStore.getDemoLeadsData({
    approvalStatus: typeof approvalStatus === 'string' ? approvalStatus : undefined,
    accessStatus: typeof accessStatus === 'string' ? accessStatus : undefined,
    status: typeof status === 'string' ? status : undefined,
    marketingStatus: typeof marketingStatus === 'string' ? marketingStatus : undefined,
    demoId: typeof demoId === 'string' ? demoId : undefined,
    salesPic: typeof salesPic === 'string' ? salesPic : undefined,
    dateFrom: typeof dateFrom === 'string' ? dateFrom : undefined,
    dateTo: typeof dateTo === 'string' ? dateTo : undefined,
    search: typeof search === 'string' ? search : undefined,
    page: typeof parsedPage === 'number' && Number.isFinite(parsedPage) ? parsedPage : undefined,
    limit: typeof parsedLimit === 'number' && Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    compact: useCompact,
    preferredOrigin: getRequestSiteOrigin(req),
    // Strict backend data isolation for MARKETING role
    assignedMarketingId: isMarketing ? adminUser?.userId : undefined,
    assignedMarketingEmail: isMarketing ? adminUser?.email : undefined,
  });

  res.setHeader('Server-Timing', `demo-approvals;dur=${Date.now() - startedAt}`);

  if (isMarketing) {
    // Strip demo access codes and code management fields from Marketing responses
    const sanitizedRegs = result.registrations.map((r) => ({
      ...r,
      activeQuickCode: undefined,
      activeQuickCodeId: undefined,
      activeQuickCodeCreatedAt: undefined,
      activeQuickCodeExpiresAt: undefined,
      activeQuickCodeStatus: undefined,
      accessGrantTokenHash: undefined,
    }));
    return res.json({
      success: true,
      pendingCount: 0,
      data: {
        ...result,
        registrations: sanitizedRegs,
      },
    });
  }

  return res.json({
    success: true,
    pendingCount: adminStore.getPendingDemoApprovalsCount(),
    data: result,
  });
});

app.get('/api/admin/demo-approvals/:requestId', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  const forceRefresh = req.query.refresh === '1';
  if (forceRefresh || !(req as any).__pgSynced) {
    await adminStore.syncFromPostgresIfStale(forceRefresh);
  }
  await adminStore.reconcileLeadsFromPostgres(forceRefresh);
  await adminStore.reconcileDemoRequestsFromPostgres();
  const adminUser = (req as any).adminUser as {
    userId?: string;
    email?: string;
    role?: StaffRole;
  } | undefined;
  const requestId = String(req.params.requestId || '');
  const reg = adminStore.getDemoRegistrationById(requestId);
  if (!reg) {
    return res.status(404).json({ success: false, error: 'Pengajuan akses demo tidak ditemukan.' });
  }
  if (
    adminUser?.role === 'MARKETING' &&
    !adminStore.isDemoRequestAssignedToMarketing(reg, adminUser)
  ) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN_INSUFFICIENT_ROLE',
      error: 'Akses ditolak: permintaan demo ini tidak ditugaskan kepada Anda.',
    });
  }
  const evalRes = adminStore.evaluateDemoGrantStatus(reg);
  const quick = adminStore.getDemoRequestQuickCodeStatus(reg);
  const lead = adminStore.getLeadById(reg.leadId);
  const demo = adminStore.resolveDemoBySlug(reg.demoSlug);
  const resolvedProductUrl = adminStore.resolveDemoProductAccessUrl({
    demoId: reg.demoId,
    demoSlug: reg.demoSlug,
    preferredOrigin: getRequestSiteOrigin(req),
  });
  const accessHistory = adminStore.getDemoAccessHistoryForRequest(requestId);
  const isMarketing = adminUser?.role === 'MARKETING';
  return res.json({
    success: true,
    data: {
      request: {
        ...reg,
        resolvedDemoUrl: resolvedProductUrl.valid ? resolvedProductUrl.url : '',
        demoUrlConfigured: resolvedProductUrl.valid,
        demoUrlWarning: resolvedProductUrl.valid ? undefined : resolvedProductUrl.error,
        marketingStatus: adminStore.resolveDemoMarketingStatus(reg),
        approvalStatus: evalRes.approvalStatus,
        codeStatus: evalRes.codeStatus,
        accessStatus: evalRes.accessStatus,
        grantedAt: evalRes.grantedAt,
        expiresAt: evalRes.expiresAt,
        remainingMs: evalRes.remainingMs,
        codeRemainingMs: evalRes.codeRemainingMs,
        ...(isMarketing
          ? {
              activeQuickCode: undefined,
              activeQuickCodeId: undefined,
              activeQuickCodeCreatedAt: undefined,
              activeQuickCodeExpiresAt: undefined,
              activeQuickCodeStatus: undefined,
              accessGrantTokenHash: undefined,
            }
          : {
              activeQuickCode: quick.code,
              activeQuickCodeId: quick.codeId,
              activeQuickCodeCreatedAt: quick.createdAt,
              activeQuickCodeExpiresAt: quick.expiresAt,
              activeQuickCodeStatus: quick.status,
            }),
      },
      lead: isMarketing
        ? { id: lead?.id, name: lead?.name, notes: lead?.notes || [] }
        : lead,
      demo: serializePublicDemoPreview(demo),
      accessHistory: isMarketing ? { codes: [], sessions: [] } : accessHistory,
    },
  });
});

app.get('/api/admin/demo-approvals/:requestId/history', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const adminUser = (req as any).adminUser as {
    userId?: string;
    email?: string;
    role?: StaffRole;
  } | undefined;
  const requestId = String(req.params.requestId || '');
  const reg = adminStore.getDemoRegistrationById(requestId);
  if (!reg) {
    return res.status(404).json({ success: false, error: 'Pengajuan akses demo tidak ditemukan.' });
  }
  if (
    adminUser?.role === 'MARKETING' &&
    !adminStore.isDemoRequestAssignedToMarketing(reg, adminUser)
  ) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN_INSUFFICIENT_ROLE',
      error: 'Akses ditolak: permintaan demo ini tidak ditugaskan kepada Anda.',
    });
  }
  const { codes, sessions } = adminStore.getDemoAccessHistoryForRequest(requestId);
  const isMarketing = adminUser?.role === 'MARKETING';
  return res.json({
    success: true,
    data: {
      requestId: reg.id,
      codes: isMarketing ? [] : codes,
      sessions: isMarketing ? [] : sessions,
      approvalHistory: reg.approvalHistory || [],
      marketingAssignmentHistory: reg.marketingAssignmentHistory || [],
      marketingFollowUpNotes: reg.marketingFollowUpNotes || [],
      extensions: reg.extensions || [],
    },
  });
});

app.post('/api/admin/demo-approvals/:requestId/assign-marketing', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '').trim();
  const marketingUserId = String(req.body?.marketingUserId || '').trim();
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : undefined;
  const adminUser = (req as any).adminUser as { name?: string; email?: string } | undefined;
  const actor = {
    name: String(adminUser?.name || adminUser?.email || 'Admin Utama').trim(),
    email: String(adminUser?.email || '').trim(),
  };

  const result = adminStore.assignMarketingToDemoRequest(requestId, marketingUserId, actor, note);
  if (!result.success || !result.registration) {
    return res.status(result.statusCode || 400).json({
      success: false,
      error: result.error || 'Gagal menetapkan marketing penanggung jawab.',
    });
  }
  await adminStore.flushToStorage();
  return res.json({
    success: true,
    message: `Permintaan demo ditugaskan ke ${result.registration.assignedMarketingName}.`,
    data: {
      ...result.registration,
      marketingStatus: adminStore.resolveDemoMarketingStatus(result.registration),
    },
  });
});

app.patch('/api/admin/demo-approvals/:requestId/marketing-status', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '').trim();
  const status = String(req.body?.status || '').trim() as import('./src/types.ts').DemoMarketingStatus;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : undefined;
  const adminUser = (req as any).adminUser as {
    userId?: string;
    name?: string;
    email?: string;
    role?: StaffRole;
  } | undefined;
  const actor = {
    userId: adminUser?.userId,
    name: String(adminUser?.name || adminUser?.email || 'Staf').trim(),
    email: String(adminUser?.email || '').trim(),
    role: (adminUser?.role || 'MARKETING') as StaffRole,
  };

  const result = adminStore.updateDemoRequestMarketingStatus(requestId, status, actor, note);
  if (!result.success || !result.registration) {
    return res.status(result.statusCode || 400).json({
      success: false,
      error: result.error || 'Gagal memperbarui status follow-up demo.',
    });
  }
  await adminStore.flushToStorage();
  return res.json({
    success: true,
    message: `Status follow-up diperbarui menjadi "${status}".`,
    data: {
      ...result.registration,
      marketingStatus: adminStore.resolveDemoMarketingStatus(result.registration),
    },
  });
});

app.post('/api/admin/demo-approvals/:requestId/review', requireSuperAdmin, (req: Request, res: Response) => {
  const requestId = String(req.params.requestId || '');
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const result = adminStore.markDemoRequestUnderReview(requestId, actor);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  return res.json({
    success: true,
    message: 'Status pengajuan diperbarui menjadi Under Review.',
    data: result.registration,
  });
});

app.post('/api/admin/demo-approvals/:requestId/approve', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '');
  const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
  const codeExpirationHours =
    req.body?.codeExpirationHours !== undefined && req.body?.codeExpirationHours !== null && req.body?.codeExpirationHours !== ''
      ? Number(req.body.codeExpirationHours)
      : DEMO_CODE_EXPIRATION_HOURS_DEFAULT;
  const demoDurationHours =
    req.body?.demoDurationHours !== undefined
      ? Number(req.body.demoDurationHours)
      : DEMO_ACCESS_DURATION_HOURS;

  const preferredOrigin = getRequestSiteOrigin(req);
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const result = adminStore.approveDemoRequest(requestId, actor, note, undefined, {
    codeExpirationHours: Number.isFinite(codeExpirationHours)
      ? codeExpirationHours
      : DEMO_CODE_EXPIRATION_HOURS_DEFAULT,
    demoDurationHours: Number.isFinite(demoDurationHours)
      ? demoDurationHours
      : DEMO_ACCESS_DURATION_HOURS,
    preferredOrigin,
  });
  if (!result.success || !result.registration || !result.plaintextCode) {
    return res.status(400).json({ success: false, error: result.error });
  }

  // CRITICAL: Commit newly generated access code hash to PostgreSQL BEFORE revealing code to Admin!
  await adminStore.flushToStorage();

  const reg = result.registration;
  const approvedMsg =
    'Pengajuan akses demo Anda telah disetujui. Tim Smart Tech akan mengirimkan kode akses khusus melalui WhatsApp untuk mengaktifkan masa penggunaan demo 7 × 24 jam.';

  // Security: NEVER send plaintext access code via unencrypted fallback logs; only notify approval status if real SMTP is configured.
  if (reg.email) {
    try {
      const linkLine = result.demoAccessUrl
        ? `Link Demo: ${result.demoAccessUrl}`
        : 'Link Demo: (URL demo produk belum dikonfigurasi)';
      const emailRes = await sendEmailNotification({
        to: reg.email,
        subject: `Pengajuan Akses Demo Disetujui (${reg.id}) — Smart Tech Digital Indonesia`,
        text: `Halo ${reg.fullName},\n\n${approvedMsg}\n\nDemo: ${reg.demoName}\n${linkLine}\nID Pengajuan: ${reg.id}\n\nTim kami akan mengirimkan kode akses khusus Anda melalui WhatsApp.\n\nSalam,\nTim Smart Tech Digital Indonesia`,
      });
      if (emailRes.status === 'sent') {
        adminStore.updateDemoCustomerNotification(reg.id, {
          status: 'sent',
          channel: 'email',
          type: 'approved',
          message: approvedMsg,
          updatedAt: new Date().toISOString(),
          provider: emailRes.provider,
        });
        await adminStore.flushToStorage();
      }
    } catch {
      // Keep recorded_in_system honestly
    }
  }

  return res.json({
    success: true,
    message:
      'Pengajuan demo disetujui dan kode akses unik berhasil diterbitkan. Masa aktif 7 × 24 jam akan dimulai saat calon klien mengaktifkan kode.',
    customerMessage: approvedMsg,
    // One-time plaintext reveal for Admin to copy & send via WhatsApp (NOT persisted in database)
    accessCode: result.plaintextCode,
    codeRecord: result.codeRecord,
    demoAccessUrl: result.demoAccessUrl || '',
    demoUrlConfigured: Boolean(result.demoAccessUrl),
    whatsappMessage: result.whatsappMessage || '',
    whatsappUrl: result.whatsappUrl || '',
    whatsappError: result.whatsappError,
    manualWhatsAppNotice:
      'Kode akses hanya ditampilkan satu kali demi keamanan. Salin kode atau klik Open WhatsApp untuk mengirimkannya langsung kepada calon klien.',
    data: adminStore.getDemoRegistrationById(reg.id) || reg,
  });
});

app.post('/api/admin/demo-approvals/:requestId/confirm-and-generate', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '').trim();
  if (!requestId) {
    return res.status(400).json({ success: false, error: 'ID permintaan demo tidak valid.' });
  }
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : undefined;
  const adminUser = (req as any).adminUser as { email?: string; name?: string } | undefined;
  const actor = {
    email: String(adminUser?.email || 'admin@smarttechindo.com').trim(),
    name: String(adminUser?.name || adminUser?.email || 'Admin').trim(),
  };

  const result = await adminStore.confirmDemoRequestAndGenerateCode(requestId, actor, { note });
  if (!result.success || !result.registration || !result.code) {
    return res.status(result.statusCode || 400).json({
      success: false,
      error: result.error || 'Gagal mengonfirmasi permintaan dan membuat kode demo.',
    });
  }

  await adminStore.flushToStorage();

  const reg = result.registration;
  let whatsappMessage = '';
  let whatsappUrl = '';
  let whatsappError: string | undefined;

  const preferredOrigin = getRequestSiteOrigin(req);
  const resolvedProductUrl = adminStore.resolveDemoProductAccessUrl({
    demoId: reg.demoId,
    demoSlug: reg.demoSlug,
    preferredOrigin,
  });

  const rawDemoName = String(reg.demoName || '').trim();
  const resolvedCategoryLabel = resolvedProductUrl.demo?.name || rawDemoName;

  if (!resolvedProductUrl.valid) {
    whatsappError =
      resolvedProductUrl.error ||
      'URL demo produk belum tersedia di database. Pesan WhatsApp tidak dibuat agar tidak mengirim tautan yang salah.';
  } else {
    try {
      whatsappMessage = buildDemoCodeWhatsAppMessage({
        fullName: reg.fullName,
        demoCategoryLabel: resolvedCategoryLabel,
        accessCode: result.code,
        demoUrl: resolvedProductUrl.url,
        apkUrl: resolvedProductUrl.demo?.apkUrl,
        appOrigin: adminStore.getDemoProductOrigin(preferredOrigin),
        lang: 'id',
      });
      const waRes = buildValidatedWhatsAppUrl({
        whatsapp: reg.whatsapp,
        fullName: reg.fullName,
        demoCategoryLabel: resolvedCategoryLabel,
        message: whatsappMessage,
        requireCategory: true,
      });
      if (waRes.valid) {
        whatsappUrl = waRes.waUrl;
      } else {
        whatsappError = waRes.error;
      }
    } catch (err: any) {
      whatsappMessage = '';
      whatsappUrl = '';
      whatsappError = err?.message || 'Gagal menyiapkan pesan WhatsApp untuk kode demo ini.';
    }
  }

  const latestReg = adminStore.getDemoRegistrationById(reg.id) || reg;
  const quick = adminStore.getDemoRequestQuickCodeStatus(latestReg);
  const evalRes = adminStore.evaluateDemoGrantStatus(latestReg);

  return res.status(result.alreadyActive ? 200 : 201).json({
    success: true,
    alreadyActive: !!result.alreadyActive,
    alreadyApproved: !!result.alreadyActive,
    generationSource: 'CUSTOMER_REQUEST',
    message: result.alreadyActive
      ? `Kode demo aktif ${result.code} sudah tersedia dan digunakan kembali (tidak dibuat duplikat).`
      : `Permintaan demo dikonfirmasi dan kode ${result.code} (berlaku 7 hari) berhasil dibuat.`,
    code: result.code,
    codeId: result.codeId,
    codeStatus: quick.status || result.codeStatus || 'ACTIVE',
    validityDays: 7,
    createdAt: result.createdAt,
    expiresAt: result.expiresAt,
    demoName: latestReg.demoName,
    demoCategoryLabel: resolvedCategoryLabel,
    demoSlug: latestReg.demoSlug,
    demoAccessUrl: resolvedProductUrl.valid ? resolvedProductUrl.url : '',
    demoUrlConfigured: resolvedProductUrl.valid,
    demoUrlWarning: resolvedProductUrl.valid ? undefined : resolvedProductUrl.error,
    fullName: latestReg.fullName,
    email: latestReg.email,
    companyName: latestReg.businessName || '',
    whatsapp: latestReg.whatsapp,
    whatsappMessage,
    whatsappUrl,
    whatsappError,
    manualWhatsAppNotice:
      'Membuka WhatsApp tidak berarti pesan sudah terkirim otomatis. Admin wajib menekan tombol Kirim di aplikasi WhatsApp.',
    data: {
      ...latestReg,
      resolvedDemoUrl: resolvedProductUrl.valid ? resolvedProductUrl.url : '',
      demoUrlConfigured: resolvedProductUrl.valid,
      demoUrlWarning: resolvedProductUrl.valid ? undefined : resolvedProductUrl.error,
      approvalStatus: evalRes.approvalStatus,
      codeStatus: evalRes.codeStatus,
      accessStatus: evalRes.accessStatus,
      grantedAt: evalRes.grantedAt,
      expiresAt: evalRes.expiresAt,
      remainingMs: evalRes.remainingMs,
      codeRemainingMs: evalRes.codeRemainingMs,
      activeQuickCode: quick.code,
      activeQuickCodeId: quick.codeId,
      activeQuickCodeCreatedAt: quick.createdAt,
      activeQuickCodeExpiresAt: quick.expiresAt,
      activeQuickCodeStatus: quick.status,
    },
  });
});

app.post('/api/admin/demo-approvals/:requestId/regenerate-code', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '');
  const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
  const codeExpirationHours =
    req.body?.codeExpirationHours !== undefined && req.body?.codeExpirationHours !== null && req.body?.codeExpirationHours !== ''
      ? Number(req.body.codeExpirationHours)
      : DEMO_CODE_EXPIRATION_HOURS_DEFAULT;
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const result = adminStore.regenerateDemoAccessCode(requestId, actor, {
    codeExpirationHours: Number.isFinite(codeExpirationHours)
      ? codeExpirationHours
      : DEMO_CODE_EXPIRATION_HOURS_DEFAULT,
    note,
    preferredOrigin: getRequestSiteOrigin(req),
  });

  if (!result.success || !result.registration || !result.plaintextCode) {
    return res.status(400).json({ success: false, error: result.error });
  }

  // CRITICAL: Commit newly generated code & superseded old code status to PostgreSQL BEFORE responding!
  await adminStore.flushToStorage();

  return res.json({
    success: true,
    message: 'Kode akses baru berhasil diterbitkan. Kode lama yang belum digunakan telah dibatalkan otomatis.',
    accessCode: result.plaintextCode,
    codeRecord: result.codeRecord,
    demoAccessUrl: result.demoAccessUrl || '',
    demoUrlConfigured: Boolean(result.demoAccessUrl),
    whatsappMessage: result.whatsappMessage || '',
    whatsappUrl: result.whatsappUrl || '',
    whatsappError: result.whatsappError,
    manualWhatsAppNotice:
      'Kode akses baru hanya ditampilkan satu kali demi keamanan. Salin kode atau klik Open WhatsApp untuk mengirimkannya langsung kepada calon klien.',
    data: adminStore.getDemoRegistrationById(result.registration.id) || result.registration,
  });
});

// ============================================================================
// UNIFIED ADMIN DEMO CODES MANAGEMENT (CRM & SALES HUB)
// - GET list: SUPER_ADMIN & ADMIN (MARKETING blocked)
// - POST generate-manual: STRICTLY SUPER_ADMIN ONLY
// - POST revoke: STRICTLY SUPER_ADMIN ONLY
// ============================================================================
app.get('/api/admin/demo-codes', requireAdminAuth, async (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role?: string } | undefined;
  const role = String(adminUser?.role || '').toUpperCase();
  if (role === 'MARKETING') {
    return res.status(403).json({
      success: false,
      error: 'Akses ditolak: manajemen kode demo hanya tersedia untuk Admin/Super Admin.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const data = adminStore.getAllDemoCodesNormalized({
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    email: typeof req.query.email === 'string' ? req.query.email : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    sourceType: typeof req.query.sourceType === 'string' ? req.query.sourceType : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
    dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
    preferredOrigin: getRequestSiteOrigin(req),
  });
  return res.json({ success: true, data });
});

app.get('/api/admin/demo-codes/:code/history', requireAdminAuth, async (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role?: string } | undefined;
  const role = String(adminUser?.role || '').toUpperCase();
  if (role === 'MARKETING') {
    return res.status(403).json({
      success: false,
      error: 'Akses ditolak: riwayat penggunaan kode demo hanya tersedia untuk Admin/Super Admin.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const codeParam = decodeURIComponent(String(req.params.code || '')).trim();
  const result = adminStore.getDemoCodeUsageHistory(codeParam);
  if (!result.record) {
    return res.status(404).json({
      success: false,
      error: 'Kode demo tidak ditemukan.',
    });
  }
  return res.json({ success: true, data: result });
});

const handleAdminDirectGenerateCode = async (req: Request, res: Response) => {
  try {
    const adminUser = (req as any).adminUser as { email?: string; name?: string; role?: string } | undefined;
    if (!adminUser?.email) {
      return res.status(401).json({ success: false, error: 'Sesi Super Admin diperlukan.' });
    }
    const body = req.body || {};
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase() : '';
    const demoIdRaw = typeof body.demoId === 'string' ? body.demoId.trim() : '';
    const demoSlugRaw =
      typeof body.demoSlug === 'string' && body.demoSlug.trim()
        ? body.demoSlug.trim()
        : typeof body.demoProduct === 'string'
          ? body.demoProduct.trim()
          : '';

    if (!customerEmail || !isValidEmail(customerEmail) || customerEmail.length > 160) {
      return res.status(400).json({
        success: false,
        error: 'Alamat email pelanggan yang valid wajib diisi.',
      });
    }

    if ((!demoSlugRaw && !demoIdRaw) || demoSlugRaw.toLowerCase() === 'all') {
      return res.status(400).json({
        success: false,
        error: 'Pilih satu produk demo spesifik. Kode demo wajib terikat pada produk tertentu.',
      });
    }

    const allDemos = adminStore.getManagedDemos(true);
    const byId = demoIdRaw
      ? allDemos.find((d) => d.id.toLowerCase() === demoIdRaw.toLowerCase())
      : undefined;
    const bySlug = demoSlugRaw ? adminStore.resolveDemoBySlug(demoSlugRaw) : undefined;
    if (byId && bySlug && byId.id !== bySlug.id) {
      return res.status(400).json({
        success: false,
        error: `Konflik produk demo: demoId (${demoIdRaw}) dan demoSlug (${demoSlugRaw}) mengarah ke produk berbeda.`,
      });
    }

    const resolvedDemo = byId || bySlug;
    if (!resolvedDemo) {
      return res.status(400).json({
        success: false,
        error: 'Produk demo yang dipilih tidak ditemukan.',
      });
    }

    const demoCategory = resolvedDemo.slug;
    const demoCategoryLabel = resolvedDemo.name;

    const customerName =
      typeof body.customerName === 'string' && body.customerName.trim()
        ? body.customerName.trim().slice(0, 120)
        : customerEmail.split('@')[0];
    const customerWhatsapp = typeof body.customerWhatsapp === 'string' ? body.customerWhatsapp.trim() : '';
    const customerBusiness = typeof body.customerBusiness === 'string' ? body.customerBusiness.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : '';
    const marketingId = typeof body.marketingId === 'string' ? body.marketingId.trim() : undefined;
    const referralCode = typeof body.referralCode === 'string' ? body.referralCode.trim().toUpperCase() : undefined;
    const rawDays = Number(body.validityDays);
    const validityDays = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 90 ? Math.floor(rawDays) : 7;

    const genRes = await adminStore.generateOwnerDemoCode({
      ownerEmail: adminUser.email,
      ownerName: adminUser.name || 'Super Admin',
      customerName,
      customerEmail,
      customerWhatsapp: customerWhatsapp || undefined,
      customerBusiness: customerBusiness || undefined,
      demoCategory,
      demoCategoryLabel,
      expiresInDays: validityDays,
      isManualAdminDemo: true,
      notes: notes || undefined,
      marketingId,
      referralCode,
    });

    if (!genRes.success || !genRes.record) {
      return res.status(genRes.statusCode || 400).json({
        success: false,
        error: genRes.error || 'Gagal membuat kode demo langsung.',
      });
    }

    const preferredOrigin = getRequestSiteOrigin(req);
    const resolvedProductUrl = adminStore.resolveDemoProductAccessUrl({
      demoId: resolvedDemo.id,
      demoSlug: resolvedDemo.slug,
      preferredOrigin,
    });
    let whatsappMessage = '';
    let whatsappUrl = '';
    let whatsappError: string | undefined;

    if (!resolvedProductUrl.valid) {
      whatsappError =
        resolvedProductUrl.error ||
        'URL demo produk belum tersedia di database. Pesan WhatsApp tidak dibuat agar tidak mengirim tautan yang salah.';
    } else {
      try {
        whatsappMessage = buildDemoCodeWhatsAppMessage({
          fullName: customerName,
          demoCategoryLabel,
          accessCode: genRes.record.code,
          demoUrl: resolvedProductUrl.url,
          apkUrl: resolvedProductUrl.demo?.apkUrl,
          appOrigin: adminStore.getDemoProductOrigin(preferredOrigin),
        });
        if (customerWhatsapp) {
          const waRes = buildValidatedWhatsAppUrl({
            whatsapp: customerWhatsapp,
            fullName: customerName,
            demoCategoryLabel,
            message: whatsappMessage,
            requireCategory: true,
          });
          if (waRes.valid) whatsappUrl = waRes.waUrl;
          else whatsappError = waRes.error;
        }
      } catch (err: any) {
        whatsappMessage = '';
        whatsappUrl = '';
        whatsappError = err?.message || 'Gagal menyiapkan pesan WhatsApp untuk kode demo ini.';
      }
    }

    await adminStore.flushToStorage();
    return res.status(201).json({
      success: true,
      message: `Kode demo ${genRes.record.code} berhasil diterbitkan langsung untuk ${customerEmail} (berlaku ${validityDays} hari).`,
      data: {
        ...genRes.record,
        generationSource: 'ADMIN_DIRECT',
        accessUrl: resolvedProductUrl.valid ? resolvedProductUrl.url : '',
        demoUrl: resolvedProductUrl.valid ? resolvedProductUrl.url : '',
        resolvedDemoUrl: resolvedProductUrl.valid ? resolvedProductUrl.url : '',
        demoUrlConfigured: resolvedProductUrl.valid,
        demoUrlWarning: resolvedProductUrl.valid ? undefined : resolvedProductUrl.error,
        whatsappMessage,
        whatsappUrl,
        whatsappError,
      },
    });
  } catch (err: any) {
    const classified = classifyPostgresError(err);
    console.error('[OwnerDemoCode GENERATE_DIRECT] Error:', {
      timestamp: new Date().toISOString(),
      httpStatus: classified.httpStatus,
      failureReason: classified.failureReason,
      errorCode: classified.errorCode,
      pgCode: classified.pgCode,
    });
    return res.status(classified.httpStatus).json({
      success: false,
      failureReason: classified.failureReason,
      error:
        classified.failureReason === 'DB_CONNECTION_TIMEOUT'
          ? 'Permintaan pembuatan kode memakan waktu terlalu lama. Silakan coba lagi.'
          : classified.failureReason === 'SCHEMA_NOT_READY'
            ? 'Skema database sedang diperbarui. Silakan coba beberapa saat lagi.'
            : 'Gagal menerbitkan kode demo langsung. Silakan coba lagi.',
    });
  }
};

app.post('/api/admin/demo-codes/generate-manual', requireAdminAuth, requireSuperAdmin, handleAdminDirectGenerateCode);
app.post('/api/admin/demo-codes/generate-direct', requireAdminAuth, requireSuperAdmin, handleAdminDirectGenerateCode);

app.post('/api/admin/demo-codes/:code/revoke', requireAdminAuth, requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const adminUser = (req as any).adminUser as { email?: string; name?: string } | undefined;
    const codeParam = decodeURIComponent(String(req.params.code || '')).trim();
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : undefined;
    const result = await adminStore.revokeOwnerDemoCode({
      code: codeParam,
      actorEmail: adminUser?.email || 'owner@smarttech.id',
      actorName: adminUser?.name || 'Super Admin',
      reason,
    });
    if (!result.success || !result.record) {
      return res.status(result.statusCode || 404).json({
        success: false,
        error: result.error || 'Kode demo tidak ditemukan.',
      });
    }
    return res.json({
      success: true,
      message: `Kode demo ${result.record.code} berhasil dicabut.`,
      data: result.record,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Gagal mencabut kode demo.',
    });
  }
});

app.post('/api/admin/demo-approvals/:requestId/reject', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '');
  const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const result = adminStore.rejectDemoRequest(requestId, reason, actor);
  if (!result.success || !result.registration) {
    return res.status(400).json({ success: false, error: result.error });
  }

  await adminStore.flushToStorage();

  const reg = result.registration;
  const rejectedMsg =
    'Terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo Anda belum dapat kami setujui. Silakan hubungi tim kami jika ingin mendapatkan informasi lebih lanjut.';

  if (reg.email) {
    try {
      const emailRes = await sendEmailNotification({
        to: reg.email,
        subject: `Informasi Pengajuan Akses Demo (${reg.id}) — Smart Tech Digital Indonesia`,
        text: `Halo ${reg.fullName},\n\n${rejectedMsg}\n\nID Pengajuan: ${reg.id}\nDemo: ${reg.demoName}\n\nSalam,\nTim Smart Tech Digital Indonesia`,
      });
      if (emailRes.status === 'sent') {
        adminStore.updateDemoCustomerNotification(reg.id, {
          status: 'sent',
          channel: 'email',
          type: 'rejected',
          message: rejectedMsg,
          updatedAt: new Date().toISOString(),
          provider: emailRes.provider,
        });
        await adminStore.flushToStorage();
      }
    } catch {
      // Keep recorded_in_system honestly
    }
  }

  return res.json({
    success: true,
    message: 'Pengajuan demo telah ditolak dan tercatat dalam audit log.',
    customerMessage: rejectedMsg,
    data: adminStore.getDemoRegistrationById(reg.id) || reg,
  });
});

app.post('/api/admin/demo-approvals/:requestId/reset-to-pending', requireSuperAdmin, async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  try {
    await adminStore.syncFromPostgresIfStale(true);
    const requestId = String(req.params.requestId || '').trim();
    if (!requestId) {
      return res.status(400).json({ success: false, error: 'ID permintaan demo tidak valid.' });
    }
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : undefined;
    const adminUser = (req as any).adminUser as { email?: string; name?: string } | undefined;
    const actor = {
      email: String(adminUser?.email || 'admin@smarttechindo.com').trim(),
      name: String(adminUser?.name || adminUser?.email || 'Super Admin').trim(),
    };

    const result = await adminStore.resetDemoRequestToPending(requestId, actor, { reason });
    if (!result.success || !result.registration) {
      return res.status(result.statusCode || 400).json({
        success: false,
        error: result.error || 'Gagal mengembalikan status permohonan ke Pending Approval.',
      });
    }

    // Re-read authoritative committed status before responding
    const verifiedReg = adminStore.getDemoRegistrationById(result.registration.id) || result.registration;
    if (verifiedReg.approvalStatus !== 'Pending Approval') {
      return res.status(500).json({
        success: false,
        error: 'Status di database belum berubah menjadi Pending Approval setelah reset.',
      });
    }

    return res.json({
      success: true,
      message:
        'Permohonan berhasil dikembalikan ke Pending Approval secara permanen di database. Kode lama dan sesi aktif terkait telah dicabut. Tidak ada notifikasi atau pesan WhatsApp yang dikirim.',
      revokedOwnerCodes: result.revokedOwnerCodes,
      revokedAccessCodeIds: result.revokedAccessCodeIds,
      revokedSessionIds: result.revokedSessionIds,
      data: verifiedReg,
    });
  } catch (err: any) {
    console.error('[API /api/admin/demo-approvals/reset-to-pending] Error:', err?.message || err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Gagal mengembalikan status permohonan ke Pending Approval.',
    });
  }
});

app.post('/api/admin/demo-approvals/:requestId/notes', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const requestId = String(req.params.requestId || '');
  const content = typeof req.body?.content === 'string' ? req.body.content : '';
  const channel = typeof req.body?.channel === 'string' ? req.body.channel : 'WhatsApp';
  const adminUser = (req as any).adminUser as {
    userId?: string;
    name?: string;
    email?: string;
    role?: StaffRole;
  } | undefined;
  const actor = {
    userId: adminUser?.userId,
    name: String(adminUser?.name || adminUser?.email || 'Admin').trim(),
    email: String(adminUser?.email || '').trim(),
    role: (adminUser?.role || 'SUPER_ADMIN') as StaffRole,
  };

  const result = adminStore.addMarketingFollowUpNote(requestId, content, actor, channel);
  if (!result.success) {
    return res.status(result.statusCode || 400).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  return res.status(201).json({
    success: true,
    message: 'Catatan follow-up berhasil disimpan.',
    data: result.note,
  });
});

app.get('/api/admin/demo-leads', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const {
    demoId,
    dateFrom,
    dateTo,
    businessCategory,
    selectedService,
    salesPic,
    approvalStatus,
    accessStatus,
    status,
    search,
  } = req.query;
  const result = adminStore.getDemoLeadsData({
    demoId: typeof demoId === 'string' ? demoId : undefined,
    dateFrom: typeof dateFrom === 'string' ? dateFrom : undefined,
    dateTo: typeof dateTo === 'string' ? dateTo : undefined,
    businessCategory: typeof businessCategory === 'string' ? businessCategory : undefined,
    selectedService: typeof selectedService === 'string' ? selectedService : undefined,
    salesPic: typeof salesPic === 'string' ? salesPic : undefined,
    approvalStatus: typeof approvalStatus === 'string' ? approvalStatus : undefined,
    accessStatus: typeof accessStatus === 'string' ? accessStatus : undefined,
    status: typeof status === 'string' ? status : undefined,
    search: typeof search === 'string' ? search : undefined,
  });
  return res.json({ success: true, data: result });
});

app.get('/api/admin/demo-leads/export', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const {
    demoId,
    dateFrom,
    dateTo,
    businessCategory,
    selectedService,
    salesPic,
    approvalStatus,
    accessStatus,
    status,
    search,
  } = req.query;
  const result = adminStore.getDemoLeadsData({
    demoId: typeof demoId === 'string' ? demoId : undefined,
    dateFrom: typeof dateFrom === 'string' ? dateFrom : undefined,
    dateTo: typeof dateTo === 'string' ? dateTo : undefined,
    businessCategory: typeof businessCategory === 'string' ? businessCategory : undefined,
    selectedService: typeof selectedService === 'string' ? selectedService : undefined,
    salesPic: typeof salesPic === 'string' ? salesPic : undefined,
    approvalStatus: typeof approvalStatus === 'string' ? approvalStatus : undefined,
    accessStatus: typeof accessStatus === 'string' ? accessStatus : undefined,
    status: typeof status === 'string' ? status : undefined,
    search: typeof search === 'string' ? search : undefined,
  });

  const headers = [
    'Request ID',
    'Lead ID',
    'Full Name',
    'Email',
    'WhatsApp Number',
    'Business Name',
    'Business Category',
    'Business Website',
    'Selected Service',
    'Demo ID',
    'Demo Name',
    'Demo Slug',
    'Demo URL',
    'Registration Date (UTC)',
    'Approval Status',
    'Approved At (UTC)',
    'Approved By',
    'Rejection Reason',
    'Code Status',
    'Code Issued At (UTC)',
    'Code Expires At (UTC)',
    'Code Redeemed At (UTC)',
    'Demo Access Started At (UTC)',
    'Expires At (UTC)',
    'Access Status',
    'Total Visits',
    'Last Accessed At (UTC)',
    'Sales PIC',
    'Sales Pipeline',
    'Extensions Count',
    'Lead Source',
    'Consent Status',
    'Repeat Contact',
  ];

  const rows = result.registrations.map((r) =>
    [
      r.id,
      r.leadId,
      r.fullName,
      r.email,
      r.whatsapp,
      r.businessName,
      r.businessCategory,
      r.businessWebsite || '',
      r.selectedService,
      r.demoId,
      r.demoName,
      r.demoSlug,
      r.demoUrl,
      r.registrationDate,
      r.approvalStatus || 'Pending Approval',
      r.approvedAt || '',
      r.approvedBy || '',
      r.rejectionReason || '',
      r.codeStatus || 'Not Issued',
      r.codeIssuedAt || '',
      r.codeExpiresAt || '',
      r.codeRedeemedAt || '',
      r.demoAccessStartedAt || r.grantedAt || '',
      r.expiresAt || '',
      r.accessStatus,
      r.totalAccessCount ?? 0,
      r.lastAccessedAt || '',
      r.salesPic || '',
      r.pipelineStatus,
      r.extensions?.length ?? 0,
      r.leadSource,
      r.consentStatus,
      r.isRepeatContact ? 'Yes' : 'No',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="smarttech-demo-leads.csv"');
  return res.send(csvContent);
});

app.patch('/api/admin/demo-leads/:leadId/status', (req: Request, res: Response) => {
  const idParam = String(req.params.leadId || '');
  const status = String(req.body?.status || '').trim() as LeadStatus;
  if (!DEMO_CRM_LEAD_STATUSES.has(status) && !VALID_LEAD_STATUSES.has(status)) {
    return res.status(400).json({
      success: false,
      error: 'Status pipeline penjualan tidak valid.',
    });
  }
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const result = adminStore.updateDemoLeadPipeline(idParam, status, actor);
  if (!result.success) {
    return res.status(404).json({ success: false, error: result.error || 'Lead tidak ditemukan.' });
  }
  return res.json({
    success: true,
    message: 'Status pipeline demo lead berhasil diperbarui.',
    data: result.lead,
    registration: result.registration,
  });
});

app.post('/api/admin/demo-leads/:leadId/notes', (req: Request, res: Response) => {
  const idParam = String(req.params.leadId || '');
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  const type = req.body?.type || 'Catatan';
  if (!content || content.length < 2 || content.length > 1000) {
    return res.status(400).json({ success: false, error: 'Catatan follow-up wajib diisi (2–1000 karakter).' });
  }
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const maybeReq = adminStore.getDemoRegistrationById(idParam);
  const targetLeadId = maybeReq ? maybeReq.leadId : idParam;
  const note = adminStore.addLeadNote(targetLeadId, {
    author: actor,
    type,
    content,
  });
  if (!note) {
    return res.status(404).json({ success: false, error: 'Lead tidak ditemukan.' });
  }
  return res.status(201).json({ success: true, message: 'Catatan follow-up ditambahkan.', data: note });
});

app.post('/api/admin/demo-leads/:requestId/extend', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '');
  const addedHours = Number(req.body?.addedHours ?? 168);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const result = adminStore.extendDemoAccess(requestId, { addedHours, reason }, actor);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  return res.json({
    success: true,
    message: `Akses demo berhasil diperpanjang (+${addedHours} jam).`,
    data: result.registration,
  });
});

app.post('/api/admin/demo-leads/:requestId/revoke', requireSuperAdmin, async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale(true);
  const requestId = String(req.params.requestId || '');
  const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const result = adminStore.revokeDemoAccess(requestId, reason, actor);
  if (!result.success) {
    return res.status(404).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  return res.json({
    success: true,
    message: 'Akses demo telah dicabut.',
    data: result.registration,
  });
});

app.patch('/api/admin/demo-leads/:id/assign-sales', requireSuperAdmin, (req: Request, res: Response) => {
  const idParam = String(req.params.id || '');
  const salesPic = typeof req.body?.salesPic === 'string' ? req.body.salesPic : '';
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const result = adminStore.assignDemoLeadSales(idParam, salesPic, actor);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  return res.json({
    success: true,
    message: `Sales PIC diperbarui menjadi ${salesPic.trim()}.`,
    data: result.lead,
  });
});

app.post('/api/admin/demo-leads/:id/mark-contacted', (req: Request, res: Response) => {
  const idParam = String(req.params.id || '');
  const noteText =
    typeof req.body?.note === 'string' && req.body.note.trim()
      ? req.body.note.trim()
      : 'Calon klien telah dihubungi oleh tim Sales Smart Tech.';
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const result = adminStore.updateDemoLeadPipeline(idParam, 'Contacted', actor);
  if (!result.success || !result.lead) {
    return res.status(404).json({ success: false, error: result.error || 'Lead tidak ditemukan.' });
  }
  adminStore.addLeadNote(result.lead.id, {
    author: actor,
    type: 'WhatsApp',
    content: noteText,
  });
  return res.json({
    success: true,
    message: 'Status follow-up diperbarui ke Contacted.',
    data: result.lead,
  });
});

app.post('/api/admin/demo-leads/:requestId/create-proposal', requireSuperAdmin, (req: Request, res: Response) => {
  const requestId = String(req.params.requestId || '');
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  const result = adminStore.createProposalFromDemoLead(requestId, actor);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  return res.status(201).json({
    success: true,
    message: 'Proposal penawaran berhasil dibuat dan ditautkan ke CRM.',
    data: {
      proposal: result.proposal,
      client: result.client,
    },
  });
});

// Proactive server-side expiration monitor (checks every 5 minutes in runtime)
if (process.env.NODE_ENV !== 'test') {
  setInterval(() => {
    try {
      adminStore.syncDemoExpirationNotifications();
    } catch {
      // ignore transient sync error
    }
  }, 5 * 60 * 1000).unref();
}

app.get('/api/admin/demos', (req: Request, res: Response) => {
  const preferredOrigin = getRequestSiteOrigin(req);
  const demos = adminStore.getManagedDemos(true);
  const demoLeads = adminStore.getDemoLeadsData();
  const statsByDemo = new Map(
    demoLeads.analytics.registrationsByDemo.map((s) => [s.demoId, s])
  );
  const enriched = demos.map((d) => {
    const stat = statsByDemo.get(d.id);
    const resolved = adminStore.resolveDemoProductAccessUrl({
      demoId: d.id,
      demoSlug: d.slug,
      preferredOrigin,
    });
    return {
      ...d,
      resolvedDemoUrl: resolved.valid ? resolved.url : '',
      demoUrlConfigured: resolved.valid,
      demoUrlWarning: resolved.valid ? undefined : resolved.error,
      apkAvailable: Boolean(d.apkUrl),
      visitorsCount: stat?.visitors || 0,
      registrationsCount: stat?.registrations || 0,
      conversionRate: stat?.conversionRate || 0,
    };
  });
  return res.json({ success: true, total: enriched.length, data: enriched });
});

app.post('/api/admin/demos', requireSuperAdmin, async (req: Request, res: Response) => {
  const { name, category, shortDescription, slug, thumbnail, targetRoute, demoUrl, apkUrl, apkVersion, apkFileSize, accentColor, active } = req.body || {};
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ success: false, error: 'Nama demo wajib diisi.' });
  }
  if (!category || typeof category !== 'string' || category.trim().length < 2) {
    return res.status(400).json({ success: false, error: 'Kategori demo wajib diisi.' });
  }
  if (!slug || typeof slug !== 'string' || slug.trim().length < 2) {
    return res.status(400).json({ success: false, error: 'URL slug demo wajib diisi.' });
  }

  let cleanThumbnail: string | undefined;
  if (thumbnail !== undefined && String(thumbnail).trim()) {
    const checked = sanitizeSafeAssetUrl(thumbnail);
    if (!checked) {
      return res.status(400).json({ success: false, error: 'URL gambar preview tidak valid.' });
    }
    cleanThumbnail = checked;
  }

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const result = adminStore.createManagedDemo(
    {
      name: name.trim(),
      category: category.trim(),
      shortDescription: typeof shortDescription === 'string' ? shortDescription.trim() : '',
      slug: slug.trim(),
      thumbnail: cleanThumbnail,
      targetRoute: typeof targetRoute === 'string' && targetRoute.startsWith('/') ? targetRoute.trim() : undefined,
      demoUrl: typeof demoUrl === 'string' ? demoUrl.trim() : undefined,
      apkUrl: typeof apkUrl === 'string' ? apkUrl.trim() : undefined,
      apkVersion: typeof apkVersion === 'string' ? apkVersion.trim() : undefined,
      apkFileSize: typeof apkFileSize === 'string' ? apkFileSize.trim() : undefined,
      accentColor: typeof accentColor === 'string' ? accentColor.trim() : undefined,
      active: typeof active === 'boolean' ? active : true,
    },
    actor
  );

  if (!result.success || !result.demo) {
    return res.status(400).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  const resolved = adminStore.resolveDemoProductAccessUrl({
    demoId: result.demo.id,
    demoSlug: result.demo.slug,
    preferredOrigin: getRequestSiteOrigin(req),
  });
  return res.status(201).json({
    success: true,
    message: resolved.valid
      ? 'Demo baru berhasil ditambahkan.'
      : 'Demo baru berhasil ditambahkan, tetapi URL website demo belum dikonfigurasi.',
    demoUrlConfigured: resolved.valid,
    demoUrlWarning: resolved.valid ? undefined : resolved.error,
    data: {
      ...result.demo,
      resolvedDemoUrl: resolved.valid ? resolved.url : '',
      demoUrlConfigured: resolved.valid,
      demoUrlWarning: resolved.valid ? undefined : resolved.error,
    },
  });
});

app.put('/api/admin/demos/:id', requireSuperAdmin, async (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const { name, category, shortDescription, slug, thumbnail, demoUrl, apkUrl, apkVersion, apkFileSize, active } = req.body || {};

  let cleanThumbnail: string | undefined;
  if (thumbnail !== undefined && String(thumbnail).trim()) {
    const checked = sanitizeSafeAssetUrl(thumbnail);
    if (!checked) {
      return res.status(400).json({ success: false, error: 'URL gambar preview tidak valid.' });
    }
    cleanThumbnail = checked;
  }

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const result = adminStore.updateManagedDemo(
    id,
    {
      name: typeof name === 'string' ? name : undefined,
      category: typeof category === 'string' ? category : undefined,
      shortDescription: typeof shortDescription === 'string' ? shortDescription : undefined,
      slug: typeof slug === 'string' ? slug : undefined,
      thumbnail: cleanThumbnail,
      demoUrl: typeof demoUrl === 'string' ? demoUrl : undefined,
      apkUrl: typeof apkUrl === 'string' ? apkUrl : undefined,
      apkVersion: typeof apkVersion === 'string' ? apkVersion : undefined,
      apkFileSize: typeof apkFileSize === 'string' ? apkFileSize : undefined,
      active: typeof active === 'boolean' ? active : undefined,
    },
    actor
  );

  if (!result.success || !result.demo) {
    return res.status(400).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  const resolved = adminStore.resolveDemoProductAccessUrl({
    demoId: result.demo.id,
    demoSlug: result.demo.slug,
    preferredOrigin: getRequestSiteOrigin(req),
  });
  return res.json({
    success: true,
    message: resolved.valid
      ? 'Detail demo berhasil diperbarui.'
      : 'Detail demo diperbarui, tetapi URL website demo belum dikonfigurasi.',
    demoUrlConfigured: resolved.valid,
    demoUrlWarning: resolved.valid ? undefined : resolved.error,
    data: {
      ...result.demo,
      resolvedDemoUrl: resolved.valid ? resolved.url : '',
      demoUrlConfigured: resolved.valid,
      demoUrlWarning: resolved.valid ? undefined : resolved.error,
    },
  });
});

app.patch('/api/admin/demos/:id/toggle', requireSuperAdmin, async (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const demos = adminStore.getManagedDemos(true);
  const existing = demos.find((d) => d.id === id);
  if (!existing) {
    return res.status(404).json({ success: false, error: 'Demo tidak ditemukan.' });
  }
  const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : !existing.active;
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const result = adminStore.updateManagedDemo(id, { active: nextActive }, actor);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  await adminStore.flushToStorage();
  return res.json({
    success: true,
    message: `Demo ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`,
    data: result.demo,
  });
});

app.post('/api/admin/leads/:id/follow-up', async (req: Request, res: Response) => {
  const leadId = req.params.id as string;
  const lead = adminStore.getLeadById(leadId);
  if (!lead) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });

  const { channel, subject, message, scheduleDate, scheduleTime, forceWithoutConsent, addToCalendar } = req.body || {};
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';

  if (channel === 'WhatsApp') {
    if (!lead.communicationConsent && !lead.consentGiven && !forceWithoutConsent) {
      return res.status(400).json({
        success: false,
        error: 'Pelanggan belum memberikan persetujuan komunikasi.',
      });
    }
    if (!lead.whatsapp || !isValidWhatsAppPhone(lead.whatsapp)) {
      return res.status(400).json({
        success: false,
        error: 'Nomor WhatsApp pelanggan tidak tersedia atau tidak valid (harus 8–15 digit).',
      });
    }
    const resolvedCategory = resolveLeadDemoCategory(lead);
    if (resolvedCategory.isDemoRequest && !resolvedCategory.valid) {
      return res.status(400).json({
        success: false,
        error:
          resolvedCategory.reason ||
          'Kategori demo tidak ditemukan atau tidak valid. Sistem mencegah pengiriman pesan WhatsApp dengan kategori tebakan.',
      });
    }
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ success: false, error: 'Pesan WhatsApp tidak boleh kosong.' });
    }

    const result = await dispatchWhatsAppFollowUp({
      whatsapp: lead.whatsapp,
      message: message.trim(),
    });

    const record = adminStore.addLeadFollowUp(
      leadId,
      createFollowUpRecord({
        channel: 'WhatsApp',
        author: actor,
        recipient: lead.whatsapp,
        message: message.trim(),
        status: result.status,
        provider: result.provider,
        error: result.error,
      }),
      result.success
    );

    await adminStore.flushToStorage();
    return res.json({
      success: result.success,
      mode: result.mode,
      waUrl: result.waUrl,
      message: result.mode === 'api'
        ? 'Pesan WhatsApp berhasil dikirim via WhatsApp Business API.'
        : 'Tautan WhatsApp siap dibuka & riwayat follow-up telah dicatat di CRM.',
      data: record,
    });
  }

  if (channel === 'Email') {
    if (!lead.email) {
      return res.status(400).json({ success: false, error: 'Email pelanggan tidak tersedia.' });
    }
    if (!subject || !message || !String(subject).trim() || !String(message).trim()) {
      return res.status(400).json({ success: false, error: 'Subjek dan isi email wajib diisi.' });
    }

    const emailRes = await sendEmailNotification({
      to: lead.email,
      subject: String(subject).trim(),
      text: String(message).trim(),
    });

    const record = adminStore.addLeadFollowUp(
      leadId,
      createFollowUpRecord({
        channel: 'Email',
        author: actor,
        recipient: lead.email,
        subject: String(subject).trim(),
        message: String(message).trim(),
        status: emailRes.status,
        provider: emailRes.provider,
        error: emailRes.error,
      }),
      emailRes.success
    );

    await adminStore.flushToStorage();
    return res.json({
      success: emailRes.success,
      status: emailRes.status,
      provider: emailRes.provider,
      message: emailRes.status === 'sent'
        ? 'Email follow-up berhasil dikirim ke pelanggan.'
        : 'Email follow-up telah dicatat dan diantrekan di riwayat CRM.',
      data: record,
    });
  }

  if (channel === 'Schedule') {
    if (!scheduleDate || typeof scheduleDate !== 'string') {
      return res.status(400).json({ success: false, error: 'Tanggal jadwal follow-up wajib diisi.' });
    }

    adminStore.updateLead(
      leadId,
      {
        nextFollowUpDate: scheduleDate,
        nextFollowUpTime: typeof scheduleTime === 'string' ? scheduleTime : '',
      },
      actor
    );

    const record = adminStore.addLeadFollowUp(
      leadId,
      createFollowUpRecord({
        channel: 'Schedule',
        author: actor,
        recipient: lead.name,
        message: `${scheduleDate}${scheduleTime ? ` ${scheduleTime}` : ''} — ${message || 'Jadwal follow-up prospek'}`,
        status: 'scheduled',
        provider: 'crm_calendar',
      }),
      false
    );

    if (addToCalendar !== false) {
      adminStore.createEvent({
        title: `Follow-up Lead: ${lead.name}${lead.company ? ` (${lead.company})` : ''}`,
        type: 'Konsultasi',
        date: scheduleDate,
        time: scheduleTime || '10:00 WIB',
        clientName: lead.name,
        status: 'Terkonfirmasi',
        location: lead.followUpPreference || 'WhatsApp / Email',
      }, actor);
    }

    await adminStore.flushToStorage();
    return res.json({
      success: true,
      message: 'Jadwal follow-up berhasil disimpan & disinkronkan ke kalender CRM.',
      data: record,
    });
  }

  return res.status(400).json({ success: false, error: 'Kanal follow-up tidak valid (gunakan WhatsApp, Email, atau Schedule).' });
});

app.post('/api/admin/leads/:id/convert-to-consultation', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || 'Admin';
    const result = adminStore.convertLeadToConsultation(req.params.id as string, actor);
    await adminStore.flushToStorage();
    res.json({
      success: true,
      message: result.alreadyConverted
        ? 'Lead telah terkonversi sebelumnya ke alur konsultasi.'
        : 'Lead berhasil diteruskan ke alur Konsultasi Resmi Smart Tech!',
      data: result
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || 'Gagal mengonversi lead' });
  }
});

app.post('/api/admin/leads/:id/convert-to-client', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const body = req.body || {};
    const rawDealValue = body.dealValue !== undefined && body.dealValue !== '' ? Number(body.dealValue) : undefined;
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
    const portalUrl = host ? `${proto}://${host}/portal` : 'https://www.smarttechindo.com/portal';

    const result = adminStore.convertLeadToClient(req.params.id as string, actor, {
      name: typeof body.name === 'string' ? body.name.trim() : undefined,
      company: typeof body.company === 'string' ? body.company.trim() : undefined,
      email: typeof body.email === 'string' ? body.email.trim() : undefined,
      phone: typeof body.phone === 'string' ? body.phone.trim() : undefined,
      productName: typeof body.productName === 'string' ? body.productName.trim() : undefined,
      packageName: typeof body.packageName === 'string' ? body.packageName.trim() : undefined,
      dealValue: typeof rawDealValue === 'number' && Number.isFinite(rawDealValue) ? rawDealValue : undefined,
      projectNotes: typeof body.projectNotes === 'string' ? body.projectNotes.trim() : undefined,
      createProject: Boolean(body.createProject),
      projectTargetDate: typeof body.projectTargetDate === 'string' ? body.projectTargetDate.trim() : undefined,
      portalUrl,
    });
    await adminStore.flushToStorage();
    res.json({
      success: true,
      message: result.alreadyConverted
        ? 'Lead ini sudah terhubung dengan data Klien aktif.'
        : 'Lead berhasil dikonversi menjadi Klien resmi!',
      data: result,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || 'Gagal mengonversi lead menjadi klien' });
  }
});

app.delete('/api/admin/leads/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || 'Admin';
  const ok = adminStore.deleteLead(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Lead berhasil dihapus' });
});

// ============================================================================
// 8. ADMIN DASHBOARD & CRM REST APIS (All protected by requireAdminAuth above)
// ============================================================================

// Dashboard Summary KPI
app.get('/api/admin/dashboard', (_req: Request, res: Response) => {
  const summary = adminStore.getDashboardSummary();
  res.json({ success: true, data: summary });
});

// Consultations CRUD
app.get('/api/admin/consultations', (req: Request, res: Response) => {
  const { status, search, priority } = req.query;
  const list = adminStore.getAllConsultations({
    status: status as string,
    search: search as string,
    priority: priority as string
  });
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/consultations', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const item = adminStore.createConsultation(req.body, actor);
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Konsultasi berhasil dibuat', data: item });
});

app.get('/api/admin/consultations/:id', (req: Request, res: Response) => {
  const item = adminStore.getConsultationById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/consultations/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateConsultation(req.params.id as string, req.body, actor);
  if (!updated) return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Konsultasi berhasil diperbarui', data: updated });
});

app.delete('/api/admin/consultations/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const ok = adminStore.deleteConsultation(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Konsultasi berhasil dihapus' });
});

// Clients CRM CRUD
app.get('/api/admin/clients', (req: Request, res: Response) => {
  const { search } = req.query;
  const list = adminStore.getAllClients(search as string);
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/clients', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const item = adminStore.createClient(req.body, actor);
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Klien berhasil didaftarkan', data: item });
});

app.get('/api/admin/clients/:id', (req: Request, res: Response) => {
  const item = adminStore.getClientById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Klien tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/clients/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateClient(req.params.id as string, req.body, actor);
  if (!updated) return res.status(404).json({ success: false, error: 'Klien tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Data klien berhasil diperbarui', data: updated });
});

app.delete('/api/admin/clients/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const ok = adminStore.deleteClient(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Klien tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Klien berhasil dihapus' });
});

// Proposals CRUD & Lifecycle
app.get('/api/admin/proposals', (_req: Request, res: Response) => {
  const list = adminStore.getAllProposals();
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/proposals', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const item = adminStore.createProposal(req.body, actor);
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Proposal penawaran berhasil dibuat', data: item });
});

app.get('/api/admin/proposals/:id', (req: Request, res: Response) => {
  const item = adminStore.getProposalById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Proposal tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/proposals/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateProposal(req.params.id as string, req.body, actor);
  if (!updated) return res.status(404).json({ success: false, error: 'Proposal tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Proposal berhasil diperbarui', data: updated });
});

app.delete('/api/admin/proposals/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const ok = adminStore.deleteProposal(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Proposal tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Proposal berhasil dihapus' });
});

app.post('/api/admin/proposals/:id/convert-to-project', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const result = adminStore.convertProposalToProject(req.params.id as string, actor);
    await adminStore.flushToStorage();
    res.json({
      success: true,
      message: 'Proposal berhasil disetujui & dikonversi menjadi Proyek Aktif!',
      data: result
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || 'Gagal mengonversi proposal' });
  }
});

// Projects CRUD & Milestones
app.get('/api/admin/projects', (req: Request, res: Response) => {
  const { search } = req.query;
  const list = adminStore.getAllProjects(search as string);
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/projects', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const item = adminStore.createProject(req.body, actor);
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Proyek berhasil dibuat', data: item });
});

app.get('/api/admin/projects/:id', (req: Request, res: Response) => {
  const item = adminStore.getProjectById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/projects/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateProject(req.params.id as string, req.body, actor);
  if (!updated) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Proyek berhasil diperbarui', data: updated });
});

app.post('/api/admin/projects/:id/milestone', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const item = adminStore.addProjectMilestone(req.params.id as string, req.body, actor);
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Milestone berhasil ditambahkan', data: item });
});

app.post('/api/admin/projects/:id/task', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const item = adminStore.addProjectTask(req.params.id as string, req.body, actor);
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Tugas berhasil ditambahkan', data: item });
});

app.post('/api/admin/projects/:id/revision', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const item = adminStore.addProjectRevision(req.params.id as string, req.body, req.body.requestedBy || actor);
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Revisi berhasil dicatat', data: item });
});

app.delete('/api/admin/projects/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const ok = adminStore.deleteProject(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Proyek berhasil dihapus' });
});

// Invoices CRUD & Payment Link Generator
app.get('/api/admin/invoices', (_req: Request, res: Response) => {
  const list = adminStore.getAllInvoices();
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/invoices', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const item = adminStore.createInvoice(req.body, actor);
    await adminStore.flushToStorage();
    res.json({ success: true, message: 'Tagihan berhasil dibuat', data: item });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || 'Gagal membuat tagihan' });
  }
});

app.get('/api/admin/invoices/:id', (req: Request, res: Response) => {
  const item = adminStore.getInvoiceById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Tagihan tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/invoices/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateInvoice(req.params.id as string, req.body, actor);
  if (!updated) return res.status(404).json({ success: false, error: 'Tagihan tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Tagihan berhasil diperbarui', data: updated });
});

app.post('/api/admin/invoices/:id/record-payment', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const result = adminStore.recordInvoicePayment(
      req.params.id as string,
      {
        amount: Number(req.body?.amount),
        paymentMethod: typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod : undefined,
        paymentDate: typeof req.body?.paymentDate === 'string' ? req.body.paymentDate : undefined,
        stageLabel: typeof req.body?.stageLabel === 'string' ? req.body.stageLabel : undefined,
        transactionRef: typeof req.body?.transactionRef === 'string' ? req.body.transactionRef : undefined,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
      },
      actor
    );
    if (!result) return res.status(404).json({ success: false, error: 'Tagihan tidak ditemukan' });
    await adminStore.flushToStorage();
    return res.json({
      success: true,
      message: result.commission
        ? `Pembayaran dicatat dan komisi ${result.commission.referralCode} sebesar Rp ${result.commission.commissionAmount.toLocaleString('id-ID')} otomatis tercatat.`
        : 'Pembayaran tagihan berhasil dicatat.',
      data: result,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message || 'Gagal mencatat pembayaran tagihan.' });
  }
});

app.delete('/api/admin/invoices/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const ok = adminStore.deleteInvoice(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Tagihan tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Tagihan berhasil dihapus' });
});

// Generate Real ArtoPay Payment Link for Invoice (Disabled for Consulting Model)
app.post('/api/admin/invoices/:id/generate-artopay', async (_req: Request, res: Response) => {
  return res.status(400).json({
    success: false,
    error: 'Sistem pembayaran online untuk invoice Smart Tech telah dinonaktifkan. Seluruh tagihan dikelola secara manual via Transfer Bank / Termin Kontrak.'
  });
});

// Calendar, Documents, Reports, Settings, Logs
app.get('/api/admin/calendar', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getAllEvents() });
});

app.post('/api/admin/calendar', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const event = adminStore.createEvent(req.body, actor);
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Agenda berhasil ditambahkan', data: event });
});

app.delete('/api/admin/calendar/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const ok = adminStore.deleteEvent(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Agenda tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Agenda berhasil dihapus' });
});

app.get('/api/admin/documents', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getAllDocuments() });
});

app.post('/api/admin/documents', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const doc = adminStore.createDocument(req.body, actor);
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Dokumen berhasil diarsipkan', data: doc });
});

app.delete('/api/admin/documents/:id', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const ok = adminStore.deleteDocument(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Dokumen tidak ditemukan' });
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Dokumen berhasil dihapus' });
});

app.get('/api/admin/reports', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getReports() });
});

app.get('/api/admin/settings', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getSettings() });
});

app.put('/api/admin/settings', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateSettings(req.body, actor);
  await adminStore.flushToStorage();
  res.json({ success: true, message: 'Pengaturan berhasil disimpan', data: updated });
});

app.get('/api/admin/activity-logs', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getActivityLogs() });
});

app.get('/api/admin/activity-logs', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getActivityLogs() });
});

// ============================================================================
// 8.5 ADMIN MARKETING REFERRAL & COMMISSION MANAGEMENT APIS
// (Protected by global requireAdminAuth)
// ============================================================================
app.get('/api/admin/marketing/overview', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const data = adminStore.getAdminMarketingOverview({
    marketingId: typeof req.query.marketingId === 'string' ? req.query.marketingId : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
  });
  return res.json({ success: true, data });
});

app.get('/api/admin/marketing/accounts', async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  return res.json({ success: true, data: adminStore.getAllMarketingAccounts() });
});

app.post('/api/admin/marketing/accounts', requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const created = adminStore.createMarketingAccount(
      {
        name: typeof req.body?.name === 'string' ? req.body.name : '',
        email: typeof req.body?.email === 'string' ? req.body.email : '',
        whatsapp: typeof req.body?.whatsapp === 'string' ? req.body.whatsapp : '',
        referralCode: typeof req.body?.referralCode === 'string' ? req.body.referralCode : undefined,
        password: typeof req.body?.password === 'string' ? req.body.password : '',
        status: req.body?.status === 'inactive' ? 'inactive' : 'active',
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
      },
      actor
    );
    await adminStore.flushToStorage();
    return res.status(201).json({
      success: true,
      message: `Akun marketing ${created.name} (${created.referralCode}) berhasil dibuat.`,
      data: created,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message || 'Gagal membuat akun marketing.' });
  }
});

app.put('/api/admin/marketing/accounts/:id', requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const updated = adminStore.updateMarketingAccount(
      String(req.params.id || ''),
      {
        name: typeof req.body?.name === 'string' ? req.body.name : undefined,
        email: typeof req.body?.email === 'string' ? req.body.email : undefined,
        whatsapp: typeof req.body?.whatsapp === 'string' ? req.body.whatsapp : undefined,
        referralCode: typeof req.body?.referralCode === 'string' ? req.body.referralCode : undefined,
        password: typeof req.body?.password === 'string' ? req.body.password : undefined,
        status: req.body?.status === 'active' || req.body?.status === 'inactive' ? req.body.status : undefined,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
      },
      actor
    );
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Akun marketing tidak ditemukan.' });
    }
    await adminStore.flushToStorage();
    return res.json({
      success: true,
      message: 'Profil akun marketing berhasil diperbarui.',
      data: updated,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message || 'Gagal memperbarui akun marketing.' });
  }
});

app.get('/api/admin/marketing/referrals', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const overview = adminStore.getAdminMarketingOverview({
    marketingId: typeof req.query.marketingId === 'string' ? req.query.marketingId : undefined,
  });
  return res.json({
    success: true,
    data: {
      events: overview.referrals,
      referredLeads: overview.referredLeads,
    },
  });
});

app.get('/api/admin/marketing/performance', async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  return res.json({ success: true, data: adminStore.getMarketingPerformanceSummaries() });
});

app.get('/api/admin/marketing/commissions', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const overview = adminStore.getAdminMarketingOverview({
    marketingId: typeof req.query.marketingId === 'string' ? req.query.marketingId : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
  });
  return res.json({ success: true, data: overview.commissions });
});

app.get('/api/admin/marketing/commissions/export', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const overview = adminStore.getAdminMarketingOverview({
    marketingId: typeof req.query.marketingId === 'string' ? req.query.marketingId : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
  });

  const headers = [
    'Commission ID',
    'Tanggal',
    'Marketing',
    'Kode Referral',
    'Nama Klien',
    'Invoice ID',
    'Order ID',
    'Referensi Transaksi',
    'Tahap Pembayaran',
    'Nilai Transaksi Bruto',
    'Pembayaran Bersih Diterima',
    'Persentase Komisi (%)',
    'Nominal Komisi (IDR)',
    'Status',
    'Payment ID',
    'Tanggal Disetujui',
    'Tanggal Dibayar',
    'Alasan Pembatalan / Refund',
  ];

  const rows = overview.commissions.map((c) =>
    [
      c.id,
      c.createdAt,
      c.marketingName || '',
      c.referralCode,
      c.clientName || '',
      c.invoiceId || '',
      c.orderId || '',
      c.transactionRef,
      c.paymentStageLabel || '',
      c.grossTransactionAmount,
      c.netPaymentReceived,
      c.commissionRate,
      c.commissionAmount,
      c.status,
      c.paymentId || '',
      c.approvedAt || '',
      c.paidAt || '',
      c.cancelReason || '',
    ]
      .map(csvEscapeCell)
      .join(',')
  );

  const csvBody = '\uFEFF' + [headers.map(csvEscapeCell).join(','), ...rows].join('\r\n');
  const todayStr = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="smarttech-marketing-commissions-${todayStr}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(csvBody);
});

app.post('/api/admin/marketing/commissions/:id/approve', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const updated = adminStore.approveCommission(
      String(req.params.id || ''),
      actor,
      typeof req.body?.notes === 'string' ? req.body.notes : undefined
    );
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Data komisi tidak ditemukan.' });
    }
    await adminStore.flushToStorage();
    return res.json({ success: true, message: 'Komisi marketing berhasil disetujui.', data: updated });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message || 'Gagal menyetujui komisi.' });
  }
});

app.post('/api/admin/marketing/commissions/:id/cancel', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim()
      : 'Dibatalkan oleh Admin';
    const updated = adminStore.cancelCommission(String(req.params.id || ''), reason, actor);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Data komisi tidak ditemukan.' });
    }
    await adminStore.flushToStorage();
    return res.json({ success: true, message: 'Komisi marketing berhasil dibatalkan.', data: updated });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message || 'Gagal membatalkan komisi.' });
  }
});

app.get('/api/admin/marketing/payments', async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  return res.json({ success: true, data: adminStore.getAdminMarketingOverview().payments });
});

app.post('/api/admin/marketing/payments', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const result = adminStore.payCommissions(
      {
        marketingId: typeof req.body?.marketingId === 'string' ? req.body.marketingId : '',
        commissionIds: Array.isArray(req.body?.commissionIds) ? req.body.commissionIds : [],
        paymentDate: typeof req.body?.paymentDate === 'string' ? req.body.paymentDate : undefined,
        paymentMethod: typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod : 'Transfer Bank BCA',
        referenceNumber: typeof req.body?.referenceNumber === 'string' ? req.body.referenceNumber : undefined,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
      },
      actor
    );
    await adminStore.flushToStorage();
    return res.status(201).json({
      success: true,
      message: `Pembayaran komisi ${result.payment.id} sebesar Rp ${result.payment.amount.toLocaleString('id-ID')} berhasil dicatat.`,
      data: result,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message || 'Gagal memproses pembayaran komisi.' });
  }
});

app.get('/api/admin/marketing/settings', async (_req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  return res.json({ success: true, data: adminStore.getReferralSettings() });
});

app.put('/api/admin/marketing/settings', async (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
    const updated = adminStore.updateReferralSettings(
      {
        defaultCommissionRate: req.body?.defaultCommissionRate,
        attributionWindowDays: req.body?.attributionWindowDays,
        allowManualReferralCode: req.body?.allowManualReferralCode,
      },
      actor
    );
    await adminStore.flushToStorage();
    return res.json({
      success: true,
      message: `Pengaturan referral diperbarui (Komisi default: ${updated.defaultCommissionRate}%).`,
      data: updated,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message || 'Gagal memperbarui pengaturan referral.' });
  }
});

// Admin Pricing Packages Management (Protected by requireAdminAuth)
const ALLOWED_PRICING_IDS = new Set<PricingTierId>(['essential', 'professional', 'business', 'enterprise']);
const ALLOWED_PRICING_CATEGORIES = new Set(['website', 'ecommerce', 'webapp', 'marketplace']);

app.get('/api/admin/pricing', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getPricingPackages(true) });
});

app.put('/api/admin/pricing', async (req: Request, res: Response) => {
  const rawPackages = req.body?.packages;
  if (!Array.isArray(rawPackages) || rawPackages.length === 0 || rawPackages.length > 8) {
    return res.status(400).json({
      success: false,
      error: 'Daftar paket harus berupa array yang valid (1–8 paket).',
    });
  }

  const sanitized: PricingPackageConfig[] = [];
  for (let i = 0; i < rawPackages.length; i++) {
    const item = rawPackages[i];
    if (!item || typeof item !== 'object') {
      return res.status(400).json({ success: false, error: `Format paket pada indeks ${i} tidak valid.` });
    }

    const tierId = typeof item.id === 'string' && ALLOWED_PRICING_IDS.has(item.id as PricingTierId)
      ? (item.id as PricingTierId)
      : null;
    if (!tierId) {
      return res.status(400).json({ success: false, error: `ID paket tidak valid: ${String(item.id)}` });
    }

    const fallback = PRICING_PACKAGE_BY_ID[tierId];
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 80) : '';
    if (name.length < 2) {
      return res.status(400).json({ success: false, error: `Nama paket (${tierId}) wajib diisi (minimal 2 karakter).` });
    }

    const parsedPrice = Number(item.startingPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 10_000_000_000) {
      return res.status(400).json({ success: false, error: `Harga paket (${name}) tidak valid.` });
    }

    const rawPriceDisplay = typeof item.priceDisplay === 'string' ? item.priceDisplay.trim().slice(0, 60) : '';
    const priceDisplay = rawPriceDisplay || formatPackagePrice(parsedPrice, tierId === 'enterprise' ? 'Mulai' : undefined);

    const description = typeof item.description === 'string' ? item.description.trim().slice(0, 500) : fallback.description;
    if (description.length < 5) {
      return res.status(400).json({ success: false, error: `Deskripsi paket (${name}) wajib diisi.` });
    }

    const sanitizeList = (raw: unknown, maxItems: number, defaultList: string[]): string[] => {
      if (!Array.isArray(raw)) return defaultList;
      const cleaned = raw
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().slice(0, 240))
        .slice(0, maxItems);
      return cleaned.length > 0 ? cleaned : defaultList;
    };

    const allFeatures = sanitizeList(item.allFeatures, 25, fallback.allFeatures);
    const highlights = sanitizeList(item.highlights, 8, allFeatures.slice(0, 6));
    const ctaLabel = typeof item.ctaLabel === 'string' && item.ctaLabel.trim()
      ? item.ctaLabel.trim().slice(0, 80)
      : fallback.ctaLabel;
    const badgeLabel = typeof item.badgeLabel === 'string' && item.badgeLabel.trim()
      ? item.badgeLabel.trim().slice(0, 40)
      : (item.isPopular ? 'MOST POPULAR' : undefined);
    const orderNum = Number(item.order);
    const category = typeof item.category === 'string' && ALLOWED_PRICING_CATEGORIES.has(item.category)
      ? (item.category as PricingPackageConfig['category'])
      : fallback.category;

    sanitized.push({
      ...fallback,
      id: tierId,
      order: Number.isFinite(orderNum) && orderNum > 0 ? Math.round(orderNum) : i + 1,
      label: typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 60) : fallback.label,
      name,
      startingPrice: Math.round(parsedPrice),
      priceDisplay,
      description,
      category,
      serviceInterestLabel: typeof item.serviceInterestLabel === 'string' && item.serviceInterestLabel.trim()
        ? item.serviceInterestLabel.trim().slice(0, 100)
        : fallback.serviceInterestLabel,
      budgetOption: typeof item.budgetOption === 'string' && item.budgetOption.trim()
        ? item.budgetOption.trim().slice(0, 60)
        : fallback.budgetOption,
      isPopular: Boolean(item.isPopular),
      isActive: item.isActive !== false,
      badgeLabel,
      ctaLabel,
      consultationActionLabel: ctaLabel,
      requestType: item.requestType === 'Minta Penawaran Harga' ? 'Minta Penawaran Harga' : fallback.requestType,
      timeline: typeof item.timeline === 'string' && item.timeline.trim() ? item.timeline.trim().slice(0, 80) : fallback.timeline,
      idealFor: typeof item.idealFor === 'string' && item.idealFor.trim() ? item.idealFor.trim().slice(0, 300) : fallback.idealFor,
      commercialNote: typeof item.commercialNote === 'string' && item.commercialNote.trim()
        ? item.commercialNote.trim().slice(0, 300)
        : fallback.commercialNote,
      highlights,
      allFeatures,
      serviceBoundaries: sanitizeList(item.serviceBoundaries, 12, fallback.serviceBoundaries),
      deliverables: sanitizeList(item.deliverables, 12, fallback.deliverables),
      addOns: Array.isArray(item.addOns)
        ? item.addOns
            .filter((a: any) => a && typeof a.name === 'string' && a.name.trim())
            .map((a: any) => ({
              name: String(a.name).trim().slice(0, 140),
              price: typeof a.price === 'string' ? a.price.trim().slice(0, 60) : 'Sesuai Scope',
            }))
            .slice(0, 10)
        : fallback.addOns,
      relevantDemoSlugs: fallback.relevantDemoSlugs,
    });
  }

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updatePricingPackages(sanitized, actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Paket layanan dan harga berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/pricing/reset', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetPricingPackages(actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Paket layanan Website Development berhasil dikembalikan ke konfigurasi standar.',
    data: restored,
  });
});

// Admin Digital Marketing Pricing Management (Protected by requireAdminAuth)
const ALLOWED_DM_PRICING_IDS = new Set<DigitalMarketingTierId>([
  'dm-starter',
  'dm-professional',
  'dm-business',
  'dm-enterprise',
]);

app.get('/api/admin/pricing/digital-marketing', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getDigitalMarketingPackages(true) });
});

app.put('/api/admin/pricing/digital-marketing', async (req: Request, res: Response) => {
  const rawPackages = req.body?.packages;
  if (!Array.isArray(rawPackages) || rawPackages.length === 0 || rawPackages.length > 8) {
    return res.status(400).json({
      success: false,
      error: 'Daftar paket Digital Marketing harus berupa array yang valid (1–8 paket).',
    });
  }

  const sanitized: DigitalMarketingPackageConfig[] = [];
  for (let i = 0; i < rawPackages.length; i++) {
    const item = rawPackages[i];
    if (!item || typeof item !== 'object') {
      return res.status(400).json({ success: false, error: `Format paket pada indeks ${i} tidak valid.` });
    }

    const tierId = typeof item.id === 'string' && ALLOWED_DM_PRICING_IDS.has(item.id as DigitalMarketingTierId)
      ? (item.id as DigitalMarketingTierId)
      : null;
    if (!tierId) {
      return res.status(400).json({ success: false, error: `ID paket Digital Marketing tidak valid: ${String(item.id)}` });
    }

    const fallback = DIGITAL_MARKETING_PACKAGE_BY_ID[tierId];
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 80) : '';
    if (name.length < 2) {
      return res.status(400).json({ success: false, error: `Nama paket (${tierId}) wajib diisi.` });
    }

    const parsedFee = Number(item.startingPrice ?? item.monthlyFee);
    if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 10_000_000_000) {
      return res.status(400).json({ success: false, error: `Management fee (${name}) tidak valid.` });
    }

    const rawPriceDisplay = typeof item.priceDisplay === 'string' ? item.priceDisplay.trim().slice(0, 60) : '';
    const priceDisplay = rawPriceDisplay || formatPackagePrice(parsedFee);
    const billingPeriod = typeof item.billingPeriod === 'string' && item.billingPeriod.trim()
      ? item.billingPeriod.trim().slice(0, 30)
      : fallback.billingPeriod;
    const campaignQuota = typeof item.campaignQuota === 'string' && item.campaignQuota.trim()
      ? item.campaignQuota.trim().slice(0, 50)
      : fallback.campaignQuota;
    const description = typeof item.description === 'string' ? item.description.trim().slice(0, 500) : fallback.description;
    if (description.length < 5) {
      return res.status(400).json({ success: false, error: `Deskripsi paket (${name}) wajib diisi.` });
    }

    const sanitizeList = (raw: unknown, maxItems: number, defaultList: string[]): string[] => {
      if (!Array.isArray(raw)) return defaultList;
      const cleaned = raw
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().slice(0, 240))
        .slice(0, maxItems);
      return cleaned.length > 0 ? cleaned : defaultList;
    };

    const features = sanitizeList(item.features, 12, fallback.features);
    const ctaLabel = typeof item.ctaLabel === 'string' && item.ctaLabel.trim()
      ? item.ctaLabel.trim().slice(0, 80)
      : fallback.ctaLabel;
    const badgeLabel = typeof item.badgeLabel === 'string' && item.badgeLabel.trim()
      ? item.badgeLabel.trim().slice(0, 40)
      : (item.isPopular ? 'MOST POPULAR' : undefined);
    const orderNum = Number(item.order);

    sanitized.push({
      ...fallback,
      id: tierId,
      order: Number.isFinite(orderNum) && orderNum > 0 ? Math.round(orderNum) : i + 1,
      serviceCategory: 'digital-marketing',
      subcategory: 'Google Ads Management',
      name,
      startingPrice: Math.round(parsedFee),
      priceDisplay,
      billingPeriod,
      campaignQuota,
      managementFeeLabel: 'Management Fee Only',
      adBudgetNotice: 'Advertising Budget Not Included',
      description,
      features,
      ctaLabel,
      isPopular: Boolean(item.isPopular),
      badgeLabel,
      isActive: item.isActive !== false,
    });
  }

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateDigitalMarketingPackages(sanitized, actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Paket Google Ads Management berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/pricing/digital-marketing/reset', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetDigitalMarketingPackages(actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Paket Google Ads Management berhasil dikembalikan ke konfigurasi standar.',
    data: restored,
  });
});

// Admin Mobile Application Development Pricing Management (Protected by requireAdminAuth)
const ALLOWED_MOBILE_PRICING_IDS = new Set<MobileAppTierId>([
  'mobile-starter',
  'mobile-professional',
  'mobile-enterprise-pro',
  'mobile-enterprise-custom',
]);
const ALLOWED_MOBILE_PLATFORMS = new Set<MobilePlatformOption>(['Android', 'iOS', 'Android + iOS']);

app.get('/api/admin/pricing/mobile-application', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getMobileAppPackages(true) });
});

app.put('/api/admin/pricing/mobile-application', async (req: Request, res: Response) => {
  const rawPackages = req.body?.packages;
  if (!Array.isArray(rawPackages) || rawPackages.length === 0 || rawPackages.length > 8) {
    return res.status(400).json({
      success: false,
      error: 'Daftar paket Mobile Application harus berupa array yang valid (1–8 paket).',
    });
  }

  const sanitized: MobileAppPackageConfig[] = [];
  for (let i = 0; i < rawPackages.length; i++) {
    const item = rawPackages[i];
    if (!item || typeof item !== 'object') {
      return res.status(400).json({ success: false, error: `Format paket pada indeks ${i} tidak valid.` });
    }

    const tierId =
      typeof item.id === 'string' && ALLOWED_MOBILE_PRICING_IDS.has(item.id as MobileAppTierId)
        ? (item.id as MobileAppTierId)
        : null;
    if (!tierId) {
      return res.status(400).json({
        success: false,
        error: `ID paket Mobile Application tidak valid: ${String(item.id)}`,
      });
    }

    const fallback = MOBILE_APP_PACKAGE_BY_ID[tierId];
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 80) : '';
    if (name.length < 2) {
      return res.status(400).json({ success: false, error: `Nama paket (${tierId}) wajib diisi.` });
    }

    const defaultPlatform: MobilePlatformOption =
      typeof item.defaultPlatform === 'string' &&
      ALLOWED_MOBILE_PLATFORMS.has(item.defaultPlatform as MobilePlatformOption)
        ? (item.defaultPlatform as MobilePlatformOption)
        : fallback.defaultPlatform;

    const parsedPrice = Number(item.startingPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 10_000_000_000) {
      return res.status(400).json({ success: false, error: `Harga paket (${name}) tidak valid.` });
    }

    const rawPriceDisplay =
      typeof item.priceDisplay === 'string' ? item.priceDisplay.trim().slice(0, 60) : '';
    const priceDisplay =
      rawPriceDisplay ||
      formatPackagePrice(parsedPrice, tierId === 'mobile-enterprise-custom' ? 'Mulai' : undefined);

    const description =
      typeof item.description === 'string' ? item.description.trim().slice(0, 500) : fallback.description;
    if (description.length < 5) {
      return res.status(400).json({ success: false, error: `Deskripsi paket (${name}) wajib diisi.` });
    }

    const sanitizePlatformEntry = (
      raw: any,
      fb: { price: number | null; display: string }
    ): { price: number | null; display: string } => {
      if (!raw || typeof raw !== 'object') return { ...fb };
      const disp = typeof raw.display === 'string' && raw.display.trim() ? raw.display.trim().slice(0, 60) : fb.display;
      if (raw.price === null || raw.price === '' || raw.price === undefined) {
        return { price: disp.toLowerCase().includes('custom') ? null : fb.price, display: disp };
      }
      const num = Number(raw.price);
      if (!Number.isFinite(num) || num < 0 || num > 10_000_000_000) {
        return { ...fb };
      }
      return { price: Math.round(num), display: disp };
    };

    const platformPrices = {
      Android: sanitizePlatformEntry(item.platformPrices?.Android, fallback.platformPrices.Android),
      iOS: sanitizePlatformEntry(item.platformPrices?.iOS, fallback.platformPrices.iOS),
      'Android + iOS': sanitizePlatformEntry(
        item.platformPrices?.['Android + iOS'],
        fallback.platformPrices['Android + iOS']
      ),
    };

    const features = Array.isArray(item.features)
      ? item.features
          .filter((v: unknown): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((v: string) => v.trim().slice(0, 240))
          .slice(0, 20)
      : fallback.features;

    const ctaLabel =
      typeof item.ctaLabel === 'string' && item.ctaLabel.trim()
        ? item.ctaLabel.trim().slice(0, 80)
        : fallback.ctaLabel;
    const badgeLabel =
      typeof item.badgeLabel === 'string' && item.badgeLabel.trim()
        ? item.badgeLabel.trim().slice(0, 40)
        : item.isPopular
          ? 'MOST POPULAR'
          : undefined;
    const orderNum = Number(item.order);

    sanitized.push({
      ...fallback,
      id: tierId,
      order: Number.isFinite(orderNum) && orderNum > 0 ? Math.round(orderNum) : i + 1,
      serviceCategory: 'mobile-application',
      billingPeriod: 'one-time',
      name,
      shortName: typeof item.shortName === 'string' && item.shortName.trim() ? item.shortName.trim().slice(0, 60) : name,
      defaultPlatform,
      startingPrice: Math.round(parsedPrice),
      priceDisplay,
      platformPrices,
      description,
      features: features.length > 0 ? features : fallback.features,
      ctaLabel,
      isPopular: Boolean(item.isPopular),
      badgeLabel,
      isActive: item.isActive !== false,
      commercialNote:
        typeof item.commercialNote === 'string' && item.commercialNote.trim()
          ? item.commercialNote.trim().slice(0, 300)
          : fallback.commercialNote,
    });
  }

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateMobileAppPackages(sanitized, actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Paket Mobile Application Development berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/pricing/mobile-application/reset', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetMobileAppPackages(actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Paket Mobile Application Development berhasil dikembalikan ke konfigurasi standar.',
    data: restored,
  });
});

// Admin Services Catalog Management (Protected by requireAdminAuth)
const SERVICE_CATALOG_BY_ID = DEFAULT_SERVICE_CATALOG.reduce<Record<string, ServiceCatalogItem>>(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {}
);

app.get('/api/admin/services', (req: Request, res: Response) => {
  const rawCat = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const category: ServiceLineCategory | undefined =
    rawCat === 'website-development' ||
    rawCat === 'mobile-application' ||
    rawCat === 'digital-marketing'
      ? rawCat
      : undefined;
  res.json({ success: true, data: adminStore.getServiceCatalog(category, true) });
});

app.put('/api/admin/services', async (req: Request, res: Response) => {
  const rawServices = req.body?.services;
  if (!Array.isArray(rawServices) || rawServices.length === 0 || rawServices.length > 48) {
    return res.status(400).json({
      success: false,
      error: 'Daftar layanan harus berupa array yang valid (1–48 item).',
    });
  }

  const sanitized: ServiceCatalogItem[] = [];
  for (let i = 0; i < rawServices.length; i++) {
    const item = rawServices[i];
    if (!item || typeof item !== 'object') {
      return res.status(400).json({ success: false, error: `Format layanan pada indeks ${i} tidak valid.` });
    }

    const id = typeof item.id === 'string' && /^[a-z0-9-]{3,64}$/.test(item.id.trim())
      ? item.id.trim()
      : null;
    if (!id) {
      return res.status(400).json({ success: false, error: `ID layanan tidak valid pada indeks ${i}.` });
    }

    const fallback = SERVICE_CATALOG_BY_ID[id];
    const category: ServiceLineCategory | null =
      item.category === 'website-development' ||
      item.category === 'mobile-application' ||
      item.category === 'digital-marketing'
        ? item.category
        : fallback?.category || null;
    if (!category) {
      return res.status(400).json({ success: false, error: `Kategori layanan (${id}) tidak valid.` });
    }

    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : '';
    if (title.length < 3) {
      return res.status(400).json({ success: false, error: `Judul layanan (${id}) wajib diisi.` });
    }

    const description = typeof item.description === 'string' ? item.description.trim().slice(0, 500) : '';
    if (description.length < 10) {
      return res.status(400).json({ success: false, error: `Deskripsi layanan (${title}) minimal 10 karakter.` });
    }

    const cleanList = (raw: unknown, maxItems: number, defaultVal: string[]) => {
      if (!Array.isArray(raw)) return defaultVal;
      const cleaned = raw
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().slice(0, 220))
        .slice(0, maxItems);
      return cleaned.length > 0 ? cleaned : defaultVal;
    };

    const orderNum = Number(item.order);
    const cleanedBenefits = Array.isArray(item.benefits)
      ? cleanList(item.benefits, 8, fallback?.benefits || [])
      : fallback?.benefits;
    sanitized.push({
      id,
      order: Number.isFinite(orderNum) && orderNum > 0 ? Math.round(orderNum) : i + 1,
      category,
      icon: typeof item.icon === 'string' && /^[a-z0-9_]{2,40}$/.test(item.icon.trim())
        ? item.icon.trim()
        : fallback?.icon || 'layers',
      title,
      description,
      benefits: cleanedBenefits && cleanedBenefits.length > 0 ? cleanedBenefits : undefined,
      features: cleanList(item.features, 10, fallback?.features || []),
      ctaLabel: typeof item.ctaLabel === 'string' && item.ctaLabel.trim()
        ? item.ctaLabel.trim().slice(0, 80)
        : fallback?.ctaLabel || (category === 'digital-marketing' ? 'Discuss Your Marketing Strategy' : 'Discuss Your Project'),
      serviceInterestLabel: typeof item.serviceInterestLabel === 'string' && item.serviceInterestLabel.trim()
        ? item.serviceInterestLabel.trim().slice(0, 120)
        : fallback?.serviceInterestLabel || title,
      isActive: item.isActive !== false,
    });
  }

  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateServiceCatalog(sanitized, actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Katalog layanan berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/services/reset', async (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetServiceCatalog(actor);
  await adminStore.flushToStorage();
  res.json({
    success: true,
    message: 'Katalog layanan berhasil dikembalikan ke konfigurasi standar.',
    data: restored,
  });
});

// ============================================================================
// 9. CLIENT PORTAL SECURE ENDPOINTS & SUPER ADMIN IMPERSONATION BOUNDARY
// ============================================================================
async function resolvePortalAuth(req: Request, targetClientId?: string): Promise<{
  authorized: boolean;
  mode?: 'impersonation' | 'client';
  clientId?: string;
  impersonation?: NonNullable<ReturnType<typeof verifyImpersonationToken>>;
  client?: NonNullable<ReturnType<typeof adminStore.getClientById>>;
  portalSessionToken?: string;
  status?: 401 | 403 | 503;
  error?: string;
}> {
  const impToken = extractImpersonationToken(req);
  if (impToken) {
    const imp = verifyImpersonationToken(impToken);
    if (imp.valid && imp.payload) {
      if (targetClientId && imp.payload.clientId !== targetClientId) {
        return {
          authorized: false,
          status: 403,
          error: 'Sesi View as Client terikat pada klien lain dan tidak diizinkan mengakses data klien ini.',
        };
      }
      return {
        authorized: true,
        mode: 'impersonation',
        clientId: imp.payload.clientId,
        impersonation: imp,
      };
    }
  }

  // Strictly cookie-based Client Portal session (x-portal-code header and ?code= query param are disabled)
  const portalToken = extractPortalSessionToken(req);
  if (!portalToken) {
    return {
      authorized: false,
      status: 401,
      error: 'Autentikasi Diperlukan: Silakan masuk ke Portal Klien terlebih dahulu.',
    };
  }

  const verified = await verifyPortalSessionToken(portalToken);
  if (!verified.valid || !verified.session) {
    return {
      authorized: false,
      status: verified.statusCode || 401,
      error: verified.error || 'Sesi Portal Klien tidak valid atau telah berakhir.',
    };
  }

  const authorizedClient = adminStore.getClientById(verified.session.clientId);
  if (!authorizedClient) {
    return {
      authorized: false,
      status: 401,
      error: 'Akun klien tidak ditemukan atau sesi tidak lagi valid.',
    };
  }
  if (targetClientId && authorizedClient.id !== targetClientId) {
    return {
      authorized: false,
      status: 403,
      error: 'Akses Ditolak: Anda tidak memiliki wewenang untuk mengakses data proyek klien lain.',
    };
  }
  return {
    authorized: true,
    mode: 'client',
    clientId: authorizedClient.id,
    client: authorizedClient,
    portalSessionToken: portalToken,
  };
}

app.get('/api/portal/session', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const auth = await resolvePortalAuth(req);
  if (!auth.authorized || !auth.clientId) {
    if (extractImpersonationToken(req)) {
      await adminStore.flushToStorage();
    }
    return res.json({
      success: true,
      authenticated: false,
      impersonation: { active: false },
    });
  }

  const client = adminStore.getClientById(auth.clientId);
  if (!client) {
    return res.json({
      success: true,
      authenticated: false,
      impersonation: { active: false },
    });
  }

  const projects = adminStore.getAllProjects().filter((p) => p.clientId === client.id);
  const invoices = adminStore.getAllInvoices().filter((i) => i.clientId === client.id);
  const supportTickets = adminStore.getAllSupportTickets({ clientId: client.id });

  if (auth.mode === 'impersonation' && auth.impersonation?.payload && auth.impersonation?.record) {
    adminStore.logImpersonationActivity(auth.impersonation.payload.impId, {
      action: 'VIEW_CLIENT_PORTAL',
      path: '/portal',
      details: `Memuat workspace portal klien ${client.company || client.name}`,
    });
    await adminStore.flushToStorage();
  }

  return res.json({
    success: true,
    authenticated: true,
    mode: auth.mode,
    client: {
      id: client.id,
      name: client.name,
      company: client.company,
      email: client.email,
    },
    activeProject: projects[0] || null,
    projects,
    invoices,
    supportTickets: supportTickets.map((t) => ({
      ...t,
      messages: (t.messages || []).filter((m) => !m.isInternal),
    })),
    impersonation:
      auth.mode === 'impersonation' && auth.impersonation?.record
        ? {
            active: true,
            id: auth.impersonation.record.id,
            superAdminEmail: auth.impersonation.record.superAdminEmail,
            superAdminName: auth.impersonation.record.superAdminName,
            clientId: client.id,
            clientName: client.name,
            clientCompany: client.company,
            startedAt: auth.impersonation.record.startedAt,
            expiresAt: auth.impersonation.record.expiresAt,
          }
        : { active: false },
  });
});

app.post('/api/portal/impersonation/exit', async (req: Request, res: Response) => {
  if (!verifyAdminCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_CSRF_INVALID',
      error: 'Permintaan ditolak oleh validasi origin/CSRF.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const impToken = extractImpersonationToken(req);
  const imp = impToken ? verifyImpersonationToken(impToken) : null;
  if (imp?.valid && imp.payload) {
    adminStore.endImpersonationSession(imp.payload.impId, 'manual_exit', imp.payload.superAdminEmail);
    await adminStore.flushToStorage();
  }
  clearImpersonationCookie(req, res);
  return res.json({
    success: true,
    message: 'Mode View as Client telah diakhiri.',
  });
});

app.post('/api/portal/logout', async (req: Request, res: Response) => {
  if (!verifyPortalCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'PORTAL_CSRF_INVALID',
      error: 'Permintaan ditolak oleh validasi origin/CSRF.',
    });
  }
  const token = extractPortalSessionToken(req);
  if (token) {
    await revokePortalSessionByToken(token, 'logout');
    await adminStore.flushToStorage();
  }
  clearPortalSessionCookie(req, res);
  return res.json({
    success: true,
    message: 'Anda telah keluar dari Client Portal.',
  });
});

app.post('/api/portal/login', async (req: Request, res: Response) => {
  const rate = checkLoginRateLimit(req);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak percobaan login. Silakan coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }

  const { code, accessCode, email, password } = req.body || {};
  const effectiveCode = typeof code === 'string' && code.trim() ? code : accessCode;

  let client: ReturnType<typeof adminStore.getAllClients>[number] | undefined;
  let authMethod: 'portal_email' | 'portal_code' = 'portal_code';

  if (typeof email === 'string' && email.trim()) {
    authMethod = 'portal_email';
    const verified = await verifyClientPortalEmailPassword(email, typeof password === 'string' ? password : '');
    if (!verified.success || !verified.client) {
      return res.status(401).json({
        success: false,
        error: verified.error || 'Email atau password Portal Client tidak valid.',
      });
    }
    client = verified.client;
  } else if (typeof effectiveCode === 'string' && effectiveCode.trim()) {
    authMethod = 'portal_code';
    client = adminStore.getClientByAccessCode(effectiveCode.trim());
    if (!client) {
      return res.status(401).json({
        success: false,
        error: 'Kode akses portal tidak valid atau belum terdaftar.',
      });
    }
  } else {
    return res.status(400).json({
      success: false,
      error: 'Email dan password, atau kode akses portal wajib diisi.',
    });
  }

  resetLoginRateLimit(req);

  let createdSession: Awaited<ReturnType<typeof createPortalSession>>;
  try {
    createdSession = await createPortalSession({
      clientId: client.id,
      authMethod,
      req,
    });
  } catch (err: any) {
    console.error('[PortalAuth] Failed creating portal session:', err?.message || err);
    return res.status(503).json({
      success: false,
      error: 'Layanan penyimpanan sesi Portal Klien sementara tidak tersedia. Silakan coba lagi.',
    });
  }
  setPortalSessionCookie(req, res, createdSession.token);

  const projects = adminStore.getAllProjects().filter(p => p.clientId === client!.id);
  const invoices = adminStore.getAllInvoices().filter(i => i.clientId === client!.id);
  const supportTickets = adminStore.getAllSupportTickets({ clientId: client!.id }).map((t) => ({
    ...t,
    messages: (t.messages || []).filter((m) => !m.isInternal),
  }));
  const activeProject = projects[0] || null;

  adminStore.recordClientPortalLogin(client.id, {
    timestamp: new Date().toISOString(),
    method: authMethod,
    actor: authMethod === 'portal_email' ? client.email : client.name,
  });
  adminStore.logActivity(
    client.name,
    'Portal',
    'Login Client Portal',
    authMethod === 'portal_email' ? `Email login: ${client.email}` : `Kode akses portal`
  );
  await adminStore.flushToStorage();

  return res.json({
    success: true,
    message: 'Selamat datang di Client Portal Smart Tech!',
    expiresAt: createdSession.expiresAt,
    client: {
      id: client.id,
      name: client.name,
      company: client.company,
      email: client.email,
    },
    activeProject,
    projects,
    invoices,
    supportTickets,
  });
});

app.get('/api/portal/project/:id', async (req: Request, res: Response) => {
  await adminStore.syncFromPostgresIfStale();
  const auth = await resolvePortalAuth(req);
  if (!auth.authorized) {
    if (extractImpersonationToken(req)) {
      await adminStore.flushToStorage();
    }
    return res.status(auth.status || 401).json({
      success: false,
      error: auth.error,
    });
  }

  const project = adminStore.getProjectById(req.params.id as string);
  if (!project) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });

  if (project.clientId !== auth.clientId) {
    return res.status(403).json({
      success: false,
      error:
        auth.mode === 'impersonation'
          ? 'Sesi View as Client terikat pada klien lain dan tidak diizinkan mengakses data klien ini.'
          : 'Akses Ditolak: Anda tidak memiliki wewenang untuk mengakses data proyek klien lain.',
    });
  }

  if (auth.mode === 'impersonation' && auth.impersonation?.payload) {
    adminStore.logImpersonationActivity(auth.impersonation.payload.impId, {
      action: 'VIEW_PROJECT_DETAIL',
      path: `/api/portal/project/${project.id}`,
      details: `Melihat detail proyek ${project.name}`,
    });
    await adminStore.flushToStorage();
  } else if (auth.client) {
    adminStore.logActivity(
      auth.client.name,
      'Portal',
      'Lihat Detail Proyek',
      `Klien mengakses proyek ${project.id} (${project.name})`
    );
    await adminStore.flushToStorage();
  }

  const invoices = adminStore.getAllInvoices().filter(i => i.projectId === project.id);
  const documents = project.files
    .filter(f => f.allowedForClient)
    .map(f => ({
      ...f,
      fileUrl: (f as any).fileUrl || f.url,
    }));

  res.json({
    success: true,
    mode: auth.mode,
    data: {
      project,
      invoices,
      documents,
    },
  });
});

app.post('/api/portal/feedback', async (req: Request, res: Response) => {
  if (!verifyPortalCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'PORTAL_CSRF_INVALID',
      error: 'Permintaan ditolak oleh validasi origin/CSRF.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const auth = await resolvePortalAuth(req);
  if (!auth.authorized) {
    if (extractImpersonationToken(req)) {
      await adminStore.flushToStorage();
    }
    return res.status(auth.status || 401).json({
      success: false,
      error: auth.error,
    });
  }

  const { projectId, title, description, clientName } = req.body || {};
  if (!projectId || !title) {
    return res.status(400).json({ success: false, error: 'ID Proyek dan Judul Revisi wajib diisi.' });
  }

  const project = adminStore.getProjectById(projectId);
  if (!project) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });

  if (project.clientId !== auth.clientId) {
    return res.status(403).json({
      success: false,
      error:
        auth.mode === 'impersonation'
          ? 'Sesi View as Client terikat pada klien lain dan tidak diizinkan mengakses data klien ini.'
          : 'Akses Ditolak: Anda tidak memiliki wewenang untuk mengakses data proyek klien lain.',
    });
  }

  if (auth.mode === 'impersonation' && auth.impersonation?.payload) {
    adminStore.logImpersonationActivity(auth.impersonation.payload.impId, {
      action: 'BLOCKED_PORTAL_REVISION_MUTATION',
      path: '/api/portal/feedback',
      details: `Percobaan kirim revisi atas nama klien pada proyek ${project.id} diblokir di mode View as Client`,
      blocked: true,
    });
    await adminStore.flushToStorage();
    return res.status(403).json({
      success: false,
      code: 'IMPERSONATION_SENSITIVE_ACTION_BLOCKED',
      error: 'Mode View as Client bersifat pengawasan baca-saja untuk perubahan data klien. Keluar dari View Mode untuk mengedit sebagai admin.',
    });
  }

  const rev = adminStore.addProjectRevision(projectId, { title, description }, clientName || auth.client?.name || 'Klien');
  if (!rev) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  await adminStore.flushToStorage();

  res.json({ success: true, message: 'Masukan / revisi berhasil dikirim ke Technical Lead Smart Tech!', data: rev });
});

app.post('/api/portal/support/tickets', async (req: Request, res: Response) => {
  if (!verifyPortalCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'PORTAL_CSRF_INVALID',
      error: 'Permintaan ditolak oleh validasi origin/CSRF.',
    });
  }
  await adminStore.syncFromPostgresIfStale();
  const auth = await resolvePortalAuth(req);
  if (!auth.authorized || !auth.clientId) {
    return res.status(auth.status || 401).json({ success: false, error: auth.error });
  }
  if (auth.mode === 'impersonation' && auth.impersonation?.payload) {
    adminStore.logImpersonationActivity(auth.impersonation.payload.impId, {
      action: 'BLOCKED_PORTAL_TICKET_CREATE',
      path: '/api/portal/support/tickets',
      details: 'Pembuatan tiket atas nama klien diblokir saat mode View as Client',
      blocked: true,
    });
    await adminStore.flushToStorage();
    return res.status(403).json({
      success: false,
      code: 'IMPERSONATION_SENSITIVE_ACTION_BLOCKED',
      error: 'Aksi pembuatan tiket atas nama klien diblokir saat mode View as Client.',
    });
  }

  const client = auth.client;
  if (!client) {
    return res.status(401).json({ success: false, error: 'Sesi klien tidak valid.' });
  }

  // Validate project ownership strictly against authenticated server-side clientId
  let validatedProjectId: string | undefined;
  const rawProjectId = typeof req.body?.projectId === 'string' ? req.body.projectId.trim() : '';
  if (rawProjectId.length > 0) {
    const project = adminStore.getProjectById(rawProjectId);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Proyek tidak ditemukan.',
      });
    }
    if (project.clientId !== auth.clientId) {
      return res.status(403).json({
        success: false,
        error: 'Akses Ditolak: Anda tidak memiliki wewenang untuk membuat tiket pada proyek klien lain.',
      });
    }
    validatedProjectId = project.id;
  }

  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const category = ALLOWED_SUPPORT_CATEGORIES.has(req.body?.category)
    ? req.body.category
    : 'Technical Support';
  if (subject.length < 3 || description.length < 10) {
    return res.status(400).json({ success: false, error: 'Subjek dan deskripsi minimal 10 karakter.' });
  }

  // Always bind clientId strictly to server-side authenticated client (never trust frontend clientId)
  const ticket = adminStore.createSupportTicket(
    {
      name: client.name,
      email: client.email,
      company: client.company,
      phone: client.phone,
      clientId: auth.clientId,
      projectId: validatedProjectId,
      category,
      subject,
      description,
      source: 'client_portal',
    },
    client.name
  );
  await adminStore.flushToStorage();
  return res.status(201).json({ success: true, data: ticket });
});

app.all('/api/portal/security/*', async (req: Request, res: Response) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) && !verifyPortalCsrf(req)) {
    return res.status(403).json({
      success: false,
      code: 'PORTAL_CSRF_INVALID',
      error: 'Permintaan ditolak oleh validasi origin/CSRF.',
    });
  }
  const auth = await resolvePortalAuth(req);
  if (!auth.authorized) {
    return res.status(auth.status || 401).json({ success: false, error: auth.error });
  }
  if (auth.mode === 'impersonation' && auth.impersonation?.payload) {
    adminStore.logImpersonationActivity(auth.impersonation.payload.impId, {
      action: 'BLOCKED_SECURITY_CREDENTIAL_MUTATION',
      path: req.originalUrl || req.path,
      details: 'Perubahan kredensial / keamanan akun klien diblokir saat mode View as Client',
      blocked: true,
    });
    await adminStore.flushToStorage();
    return res.status(403).json({
      success: false,
      code: 'IMPERSONATION_SENSITIVE_ACTION_BLOCKED',
      error: 'Perubahan password, kepemilikan, atau keamanan akun diblokir selama mode View as Client.',
    });
  }
  return res.status(404).json({ success: false, error: 'Endpoint keamanan tidak tersedia.' });
});

// Ensure errors on /api/* always return structured JSON (never HTML error pages)
app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Error]', err?.message || err);
  if (res.headersSent) return;
  const status =
    typeof err?.statusCode === 'number'
      ? err.statusCode
      : typeof err?.status === 'number'
      ? err.status
      : 500;
  res.status(status >= 400 ? status : 500).json({
    success: false,
    granted: false,
    errorCode: 'server_error',
    error: err?.message || 'Terjadi kesalahan pada server API.',
  });
});

// Return JSON 404 for unmatched /api and /api/* routes rather than falling through to SPA HTML
app.all(['/api', '/api/*'], (_req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'Endpoint API tidak ditemukan.' });
});

// Single Page Application / Static entry point fallback & Vite integration
const isServerless = Boolean(
  process.env.VERCEL ||
  process.env.VERCEL_ENV ||
  process.env.NOW_REGION ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.FUNCTION_NAME
);

function isNoIndexRoute(rawUrl: string): boolean {
  const clean = rawUrl.split('?')[0].replace(/\/$/, '') || '/';
  return (
    clean === '/admin' ||
    clean.startsWith('/admin/') ||
    clean === '/marketing' ||
    clean.startsWith('/marketing/') ||
    clean === '/portal' ||
    clean.startsWith('/portal/') ||
    (clean.startsWith('/demo') && clean !== '/demos') ||
    clean === '/private-demo' ||
    clean.startsWith('/private-demo/') ||
    clean === '/elane-boutique' ||
    clean.startsWith('/elane-boutique/') ||
    clean === '/app-demo' ||
    clean.startsWith('/app-demo/')
  );
}

async function initApp() {
  if (process.env.NODE_ENV !== 'test' && !isServerless) {
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd && fs.existsSync(path.join(__dirname, 'dist'))) {
      app.use(
        express.static(path.join(__dirname, 'dist'), {
          setHeaders: (res, filePath) => {
            if (filePath.endsWith(`${path.sep}index.html`)) {
              res.setHeader('Cache-Control', 'no-cache');
            } else if (
              filePath.includes(`${path.sep}assets${path.sep}`) ||
              filePath.includes(`${path.sep}images${path.sep}demo${path.sep}`)
            ) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (
              filePath.includes(`${path.sep}images${path.sep}`) ||
              /\.(png|jpe?g|webp|avif|svg|ico)$/i.test(filePath)
            ) {
              res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
            }
          },
        })
      );
      app.use(['/images', '/assets'], (_req: Request, res: Response) => {
        res.status(404).json({ success: false, error: 'Asset statis tidak ditemukan.' });
      });
      app.get('*', (req: Request, res: Response) => {
        if (isNoIndexRoute(req.originalUrl || req.path)) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        }
        res.sendFile(path.join(__dirname, 'dist', 'index.html'));
      });
    } else {
      const vitePkg = 'vite';
      const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa'
      });
      app.use(vite.middlewares);
      app.use('*', async (req: Request, res: Response, next) => {
        const url = req.originalUrl;
        try {
          const indexPath = path.resolve(__dirname, 'index.html');
          if (fs.existsSync(indexPath)) {
            let template = fs.readFileSync(indexPath, 'utf-8');
            template = await vite.transformIndexHtml(url, template);
            if (isNoIndexRoute(url)) {
              res.setHeader('X-Robots-Tag', 'noindex, nofollow');
            }
            res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
          } else {
            next();
          }
        } catch (e) {
          next(e);
        }
      });
    }

    app.listen(Number(PORT), HOST, () => {
      console.log(`Server listening on http://${HOST}:${PORT} (ArtoPay Sandbox: ${artopayAdapter.isSandboxMode() ? 'ON' : 'OFF'})`);
    });
  }
}

initApp().catch(err => {
  console.error('Failed to initialize server:', err);
});

export default app;

