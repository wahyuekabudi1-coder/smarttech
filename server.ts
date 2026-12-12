import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PaymentGateway } from './src/lib/paymentGateway.ts';
import { ArtopayAdapter } from './src/server/artopayAdapter.ts';
import { adminStore } from './src/server/adminStore.ts';
import { isPostgresConfigured, pool } from './src/server/db.ts';
import {
  getAdminAuthStatus,
  setupFirstAdmin,
  verifyAdminLogin,
  revokeAdminToken,
  extractBearerToken,
  requireAdminAuth,
  checkLoginRateLimit,
  resetLoginRateLimit,
} from './src/server/adminAuth.ts';
import {
  buildCustomerConfirmationEmail,
  sendEmailNotification,
  dispatchWhatsAppFollowUp,
  createFollowUpRecord,
} from './src/server/emailService.ts';
import type { LeadSourceCategory, LeadStatus } from './src/types.ts';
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

const VALID_LEAD_SOURCES = new Set<LeadSourceCategory>([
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
  'Uncontacted',
  'Contacted',
  'Waiting for Response',
  'Consultation Scheduled',
  'Consultation Completed',
  'Proposal Sent',
  'Negotiation',
  'Won',
  'Lost',
  'Not Qualified',
  'Baru',
  'Belum Dihubungi',
  'Sudah Dihubungi',
  'Tertarik',
  'Follow-up Lagi',
  'Tidak Tertarik',
  'Menjadi Klien',
]);

function sanitizeLeadSource(raw?: unknown): LeadSourceCategory {
  if (typeof raw === 'string' && VALID_LEAD_SOURCES.has(raw.trim() as LeadSourceCategory)) {
    return raw.trim() as LeadSourceCategory;
  }
  return 'Direct Traffic';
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
app.use('/api', async (_req, _res, next) => {
  try {
    await adminStore.syncFromPostgresIfStale();
  } catch (_) {}
  next();
});

// Serve static assets from /public and root-level image/favicon files without intercepting src/ or index.html
app.use('/public', express.static(path.join(__dirname, 'public')));
app.get(['/favicon*', '/smart-tech-logo*', '/screen.png'], (req, res, next) => {
  const filePath = path.join(__dirname, req.path);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    return res.sendFile(filePath);
  }
  next();
});

// Existing Smart Tech In-memory Store (preserves 100% existing data & functionality)
const leads = [
  {
    id: 'LEAD-001',
    name: 'Budi Santoso',
    email: 'budi@nusantaragroup.id',
    phone: '+62 812-9876-5432',
    category: 'webapp',
    categoryName: 'Aplikasi Bisnis / Internal Tool',
    budget: '15-30',
    budgetRange: 'Rp 15.000.000 – Rp 30.000.000',
    message: 'Perlu sistem internal untuk approval procurement dan pencatatan inventaris gudang.',
    status: 'Dalam Diskusi',
    createdAt: new Date(Date.now() - 3600 * 1000 * 8).toISOString()
  },
  {
    id: 'LEAD-002',
    name: 'Siti Rahmawati',
    email: 'siti@karyacreative.com',
    phone: '+62 856-7890-1234',
    category: 'ecommerce',
    categoryName: 'Toko Online / E-Commerce',
    budget: '5-15',
    budgetRange: 'Rp 5.000.000 – Rp 15.000.000',
    message: 'Ingin website e-commerce fashion dengan checkout otomatis QRIS dan integrasi kurir JNE/SiCepat.',
    status: 'Proposal Terkirim',
    createdAt: new Date(Date.now() - 3600 * 1000 * 24).toISOString()
  }
];

const clientProject = {
  clientName: 'PT Nusantara Retailindo',
  projectName: 'OmniCommerce Headless Platform',
  projectId: 'PRJ-2026-08',
  status: 'In Progress (Fase 3)',
  progressPercentage: 75,
  deadline: '28 November 2026',
  techStack: ['Next.js 15', 'TypeScript', 'PostgreSQL', 'ArtoPay Gateway', 'Docker'],
  milestones: [
    { title: 'Discovery & Requirement Analysis (FSD)', status: 'Selesai', date: '04 Okt 2026', desc: 'Penyusunan arsitektur data & scope deliverables disetujui.' },
    { title: 'UI/UX Design System & Interactive Prototype', status: 'Selesai', date: '14 Okt 2026', desc: 'Design system Figma disetujui untuk desktop dan mobile.' },
    { title: 'Core Development & ArtoPay Gateway Integration', status: 'Sedang Berjalan', date: '08 Nov 2026', desc: 'Integrasi webhook ArtoPay, keranjang belanja, & auth.' },
    { title: 'Quality Assurance, Load Test & Cloud Deployment', status: 'Menunggu', date: '28 Nov 2026', desc: 'Audit performa Core Web Vitals dan serah terima hak akses.' }
  ],
  documents: [
    { name: 'FSD_OmniCommerce_v1.2.pdf', type: 'PDF', size: '2.4 MB', updated: '06 Okt 2026' },
    { name: 'Database_Schema_PostgreSQL.sql', type: 'SQL', size: '145 KB', updated: '12 Okt 2026' },
    { name: 'API_Documentation_Swagger.json', type: 'JSON', size: '68 KB', updated: '15 Okt 2026' }
  ],
  invoices: [
    { id: 'INV-2026-001', title: 'DP Tahap 1 (50%) - Kickoff', amount: 'Rp 12.500.000', status: 'Lunas', paymentDate: '04 Okt 2026' },
    { id: 'INV-2026-002', title: 'Termin 2 (30%) - Development', amount: 'Rp 7.500.000', status: 'Lunas', paymentDate: '18 Okt 2026' },
    { id: 'INV-2026-003', title: 'Pelunasan Akhir (20%) - Handover', amount: 'Rp 5.000.000', status: 'Menunggu Pelunasan', dueDate: '28 Nov 2026', paymentMethod: 'Transfer Bank Manual (BCA)' }
  ]
};

// ============================================================================
// 1. SYSTEM HEALTH & ARTOPAY GATEWAY STATUS
// ============================================================================
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    brand: 'Smart Tech Indonesia',
    model: 'Lead Generation & Consultation',
    uptime: process.uptime(),
    database: {
      configured: isPostgresConfigured,
      status: pool ? 'connected' : 'standalone/in-memory'
    },
    paymentGateway: {
      provider: 'Artopay',
      sandbox: artopayAdapter.isSandboxMode(),
      maskedKey: artopayAdapter.getMaskedKey(),
      totalOrders: paymentGateway.getAllOrders().length
    },
    timestamp: new Date().toISOString()
  });
});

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
    const { customerName, customerEmail, customerPhone, items, returnUrl, callbackUrl } = req.body;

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

    const order = await paymentGateway.createCheckoutOrder({
      customerName,
      customerEmail,
      customerPhone,
      items,
      returnUrl,
      callbackUrl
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
  const signature = req.headers['x-artopay-signature'] || req.headers['x-signature'] || '';
  const timestamp = req.headers['x-artopay-timestamp'] || req.headers['x-timestamp'] || '';

  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}), 'utf8');

  const result = await paymentGateway.handleWebhook(rawBody, signature as string, timestamp as string);

  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    orderId: result.orderId,
    isDuplicate: result.isDuplicate || false
  });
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

app.get('/api/orders', requireAdminAuth, (_req: Request, res: Response) => {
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
// 6. LOGO UPLOAD & ASSET MANAGEMENT API (Protected Admin Only)
// ============================================================================
app.post('/api/upload-logo', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const { imageData } = req.body;
    if (!imageData || typeof imageData !== 'string') {
      return res.status(400).json({ success: false, error: 'Data gambar tidak valid atau kosong' });
    }

    const matches = imageData.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
    let buffer: Buffer;
    if (matches && matches[2]) {
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(imageData, 'base64');
    }

    const publicDir = path.join(__dirname, 'public', 'images');
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }

    const target1 = path.join(publicDir, 'smart-tech-logo.png');
    const target2 = path.join(__dirname, 'smart-tech-logo.png');
    const target3 = path.join(publicDir, 'smart-tech-logo@2x.png');

    fs.writeFileSync(target1, buffer);
    fs.writeFileSync(target2, buffer);
    fs.writeFileSync(target3, buffer);

    console.log('[LogoUpload] Logo berhasil disimpan ke', target1, `(${buffer.length} bytes)`);

    res.json({
      success: true,
      message: 'Logo resmi Smart Tech berhasil diunggah dan disimpan!',
      filePath: 'public/images/smart-tech-logo.png',
      bytes: buffer.length,
      url: `/public/images/smart-tech-logo.png?v=${Date.now()}`
    });
  } catch (err: any) {
    console.error('[LogoUpload] Error:', err.message);
    res.status(500).json({ success: false, error: err.message || 'Gagal menyimpan file logo' });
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

app.post('/api/admin/auth/setup', async (req: Request, res: Response) => {
  const rate = checkLoginRateLimit(req);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak percobaan. Silakan coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }

  const { email, password, name } = req.body || {};
  const result = await setupFirstAdmin(email, password, name);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }

  resetLoginRateLimit(req);
  res.status(201).json({
    success: true,
    message: 'Akun administrator Smart Tech berhasil diaktifkan.',
    token: result.token,
    user: result.user,
  });
});

app.post('/api/admin/auth/login', async (req: Request, res: Response) => {
  const rate = checkLoginRateLimit(req);
  if (!rate.allowed) {
    return res.status(429).json({
      success: false,
      error: `Terlalu banyak percobaan login. Silakan coba kembali dalam ${rate.retryAfterSec} detik.`,
    });
  }

  const { email, password } = req.body || {};
  const result = await verifyAdminLogin(email, password);
  if (!result.success) {
    return res.status(401).json({ success: false, error: result.error });
  }

  resetLoginRateLimit(req);
  res.json({
    success: true,
    message: 'Login berhasil.',
    token: result.token,
    user: result.user,
  });
});

app.post('/api/admin/auth/logout', requireAdminAuth, (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (token) {
    revokeAdminToken(token);
  }
  const adminUser = (req as any).adminUser;
  if (adminUser?.email) {
    adminStore.logActivity(adminUser.email, 'Auth', 'Logout Admin', 'Keluar dari CRM Dashboard');
  }
  res.json({ success: true, message: 'Berhasil keluar dari sesi admin.' });
});

app.get('/api/admin/auth/me', requireAdminAuth, (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser;
  res.json({
    success: true,
    user: {
      email: adminUser.email,
      name: adminUser.name,
      role: adminUser.role,
    },
  });
});

// Enforce Admin Auth globally for ALL remaining /api/admin/* routes
app.use('/api/admin', requireAdminAuth);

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
    interestSource,
    demoInterest,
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

  // 5. Validate Step 2 Contact fields (WhatsApp & Email)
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
  const { cleaned: cleanWA, digits: waDigits } = normalizePhoneInput(whatsapp);
  const waRequired = !noFollowUpYet;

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

  // 6. Validate explicit communication consent (must be explicitly true)
  const hasCommConsent = communicationConsent === true || (communicationConsent === undefined && consent === true);
  if (!hasCommConsent) {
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
  const recentDuplicate = existingLeads.find(l => {
    const withinWindow = (Date.now() - new Date(l.createdAt).getTime()) < 15000;
    if (!withinWindow) return false;
    const sameName = l.name.toLowerCase() === name.trim().toLowerCase();
    const sameWA = Boolean(cleanWA && l.whatsapp === cleanWA);
    const sameEmail = Boolean(cleanEmail && l.email && l.email.toLowerCase() === cleanEmail.toLowerCase());
    return sameName && (cleanWA ? sameWA : sameEmail);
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

  // 8. Sanitize Lead Source, Interest Source, and UTM parameters
  const resolvedSource = sanitizeLeadSource(leadSource || (demoInterest ? 'Demo Showcase' : 'Direct Traffic'));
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
    interestSource: finalInterestSource,
    utm: sanitizedUtm,
    landingPage: typeof landingPage === 'string' ? landingPage.trim().slice(0, 300) : '',
    referrer: typeof referrer === 'string' ? referrer.trim().slice(0, 300) : '',
    status: 'New Lead',
    consentGiven: true,
    communicationConsent: true,
    communicationConsentAt: nowIso,
    marketingConsent: marketingConsent === true,
    marketingConsentAt: marketingConsent === true ? nowIso : undefined,
    submissionId: cleanSubmissionId,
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
      confirmationEmailStatus,
      createdAt: lead.createdAt,
    },
  });
});

app.post('/api/inquiry', (req: Request, res: Response) => {
  const rate = checkPublicFormRateLimit(req, 12, 10 * 60 * 1000);
  if (!rate.allowed) {
    return res.status(429).json({ success: false, message: 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.' });
  }

  const { name, email, phone, category, budget, message, company, address, website_url, _hp } = req.body || {};
  if ((website_url && String(website_url).trim()) || (_hp && String(_hp).trim())) {
    return res.status(400).json({ success: false, message: 'Permintaan tidak valid.' });
  }

  if (!name || (!phone && !req.body.whatsapp)) {
    return res.status(400).json({ success: false, message: 'Nama dan Nomor WhatsApp wajib diisi.' });
  }

  const contactPhone = phone || req.body.whatsapp;
  const categoryNames: Record<string, string> = {
    'website': 'Website Company Profile',
    'ecommerce': 'E-commerce Website',
    'webapp': 'Custom Website / Web Application',
    'marketplace': 'Custom Website / Web Application',
    'ai-integration': 'Sistem Informasi / Dashboard',
    'maintenance': 'Website Redesign'
  };

  const categoryName = categoryNames[category] || category || 'Custom Website / Web Application';

  // 1. Sync ke CRM Leads
  const lead = adminStore.createLead({
    name: String(name).trim(),
    company: company ? String(company).trim() : '',
    serviceInterest: categoryName,
    requestType: 'Konsultasi Proyek',
    description: message ? String(message).trim() : '',
    email: email ? String(email).trim() : '',
    whatsapp: String(contactPhone).trim(),
    phone: phone ? String(phone).trim() : '',
    address: address ? String(address).trim() : '',
    budget: budget ? String(budget).trim() : 'Belum menentukan',
    source: 'Consultation',
    status: 'New Lead',
    consentGiven: true,
    communicationConsent: true,
  }, 'Website Visitor');

  // 2. Persist in AdminStore Consultation
  const consultation = adminStore.createConsultation({
    name,
    email: email || '',
    phone: contactPhone,
    company: company || address || '',
    category: category || 'general',
    categoryName,
    budget: budget || 'Fleksibel',
    budgetRange: budget ? `Rp ${budget} Juta` : 'Fleksibel',
    message: message || '-',
    priority: budget && (budget.includes('30') || budget.includes('50')) ? 'Tinggi' : 'Sedang',
    status: 'Baru Masuk'
  }, 'Website Visitor');

  adminStore.updateLead(lead.id, { consultationId: consultation.id }, 'System');

  res.json({
    success: true,
    message: 'Permintaan konsultasi berhasil diterima! Tim Smart Tech akan menindaklanjuti dalam 1x24 jam kerja.',
    data: {
      id: consultation.id,
      leadId: lead.id,
      status: consultation.status,
      createdAt: consultation.createdAt,
    }
  });
});

// Protected: Public GET /api/leads is strictly restricted to authenticated admins
app.get('/api/leads', requireAdminAuth, (_req: Request, res: Response) => {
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

app.get('/api/admin/notifications', (_req: Request, res: Response) => {
  const list = adminStore.getNotifications(40);
  const unreadCount = list.filter(n => !n.read).length;
  res.json({ success: true, unreadCount, data: list });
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

// Admin Leads Endpoints
app.get('/api/admin/leads', (req: Request, res: Response) => {
  const { search, status, marketing, source, service } = req.query;
  const list = adminStore.getAllLeads({
    search: search as string,
    status: status as string,
    marketing: marketing as string,
    source: source as string,
    service: service as string,
  });
  const uncontactedSet = new Set(['New Lead', 'Uncontacted', 'Baru', 'Belum Dihubungi']);
  const uncontacted = list.filter(l => uncontactedSet.has(l.status)).length;
  res.json({ success: true, total: list.length, uncontacted, data: list });
});

app.get('/api/admin/leads/:id', (req: Request, res: Response) => {
  const lead = adminStore.getLeadById(req.params.id as string);
  if (!lead) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  res.json({ success: true, data: lead });
});

app.post('/api/admin/leads', (req: Request, res: Response) => {
  const { name, whatsapp, email } = req.body || {};
  if (!name || (!whatsapp && !email)) {
    return res.status(400).json({ success: false, error: 'Nama dan minimal satu kontak (WhatsApp atau Email) wajib diisi.' });
  }
  const actor = (req as any).adminUser?.email || 'Admin';
  const lead = adminStore.createLead({
    ...req.body,
    source: sanitizeLeadSource(req.body.source || 'Manual'),
    status: req.body.status && VALID_LEAD_STATUSES.has(req.body.status) ? req.body.status : 'New Lead',
  }, actor);
  res.status(201).json({ success: true, message: 'Lead berhasil didaftarkan', data: lead });
});

app.put('/api/admin/leads/:id', (req: Request, res: Response) => {
  if (req.body?.status && !VALID_LEAD_STATUSES.has(req.body.status)) {
    return res.status(400).json({ success: false, error: 'Status lead tidak valid.' });
  }
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const updated = adminStore.updateLead(req.params.id as string, req.body, actor);
  if (!updated) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  res.json({ success: true, message: 'Data lead berhasil diperbarui', data: updated });
});

app.post('/api/admin/leads/:id/notes', (req: Request, res: Response) => {
  const { author, type, content } = req.body || {};
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ success: false, error: 'Isi catatan tidak boleh kosong.' });
  }
  const actor = author || (req as any).adminUser?.name || 'Admin';
  const note = adminStore.addLeadNote(req.params.id as string, {
    author: actor,
    type: type || 'Catatan',
    content: content.trim()
  });
  if (!note) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  res.json({ success: true, message: 'Catatan follow-up berhasil ditambahkan', data: note });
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
    if (!lead.whatsapp) {
      return res.status(400).json({ success: false, error: 'Nomor WhatsApp pelanggan tidak tersedia.' });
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

    return res.json({
      success: true,
      message: 'Jadwal follow-up berhasil disimpan & disinkronkan ke kalender CRM.',
      data: record,
    });
  }

  return res.status(400).json({ success: false, error: 'Kanal follow-up tidak valid (gunakan WhatsApp, Email, atau Schedule).' });
});

app.post('/api/admin/leads/:id/convert-to-consultation', (req: Request, res: Response) => {
  try {
    const actor = (req as any).adminUser?.name || 'Admin';
    const result = adminStore.convertLeadToConsultation(req.params.id as string, actor);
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

app.delete('/api/admin/leads/:id', (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || 'Admin';
  const ok = adminStore.deleteLead(req.params.id as string, actor);
  if (!ok) return res.status(404).json({ success: false, error: 'Lead tidak ditemukan' });
  res.json({ success: true, message: 'Lead berhasil dihapus' });
});

app.get('/api/client/portal', (_req: Request, res: Response) => {
  res.json({ success: true, brand: 'Smart Tech', project: clientProject });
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

app.post('/api/admin/consultations', (req: Request, res: Response) => {
  const item = adminStore.createConsultation(req.body, 'Admin');
  res.json({ success: true, message: 'Konsultasi berhasil dibuat', data: item });
});

app.get('/api/admin/consultations/:id', (req: Request, res: Response) => {
  const item = adminStore.getConsultationById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/consultations/:id', (req: Request, res: Response) => {
  const updated = adminStore.updateConsultation(req.params.id as string, req.body, 'Admin');
  if (!updated) return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
  res.json({ success: true, message: 'Konsultasi berhasil diperbarui', data: updated });
});

app.delete('/api/admin/consultations/:id', (req: Request, res: Response) => {
  const ok = adminStore.deleteConsultation(req.params.id as string, 'Admin');
  if (!ok) return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
  res.json({ success: true, message: 'Konsultasi berhasil dihapus' });
});

// Clients CRM CRUD
app.get('/api/admin/clients', (req: Request, res: Response) => {
  const { search } = req.query;
  const list = adminStore.getAllClients(search as string);
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/clients', (req: Request, res: Response) => {
  const item = adminStore.createClient(req.body, 'Admin');
  res.json({ success: true, message: 'Klien berhasil didaftarkan', data: item });
});

app.get('/api/admin/clients/:id', (req: Request, res: Response) => {
  const item = adminStore.getClientById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Klien tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/clients/:id', (req: Request, res: Response) => {
  const updated = adminStore.updateClient(req.params.id as string, req.body, 'Admin');
  if (!updated) return res.status(404).json({ success: false, error: 'Klien tidak ditemukan' });
  res.json({ success: true, message: 'Data klien berhasil diperbarui', data: updated });
});

app.delete('/api/admin/clients/:id', (req: Request, res: Response) => {
  const ok = adminStore.deleteClient(req.params.id as string, 'Admin');
  if (!ok) return res.status(404).json({ success: false, error: 'Klien tidak ditemukan' });
  res.json({ success: true, message: 'Klien berhasil dihapus' });
});

// Proposals CRUD & Lifecycle
app.get('/api/admin/proposals', (_req: Request, res: Response) => {
  const list = adminStore.getAllProposals();
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/proposals', (req: Request, res: Response) => {
  const item = adminStore.createProposal(req.body, 'Admin');
  res.json({ success: true, message: 'Proposal penawaran berhasil dibuat', data: item });
});

app.get('/api/admin/proposals/:id', (req: Request, res: Response) => {
  const item = adminStore.getProposalById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Proposal tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/proposals/:id', (req: Request, res: Response) => {
  const updated = adminStore.updateProposal(req.params.id as string, req.body, 'Admin');
  if (!updated) return res.status(404).json({ success: false, error: 'Proposal tidak ditemukan' });
  res.json({ success: true, message: 'Proposal berhasil diperbarui', data: updated });
});

app.delete('/api/admin/proposals/:id', (req: Request, res: Response) => {
  const ok = adminStore.deleteProposal(req.params.id as string, 'Admin');
  if (!ok) return res.status(404).json({ success: false, error: 'Proposal tidak ditemukan' });
  res.json({ success: true, message: 'Proposal berhasil dihapus' });
});

app.post('/api/admin/proposals/:id/convert-to-project', (req: Request, res: Response) => {
  try {
    const result = adminStore.convertProposalToProject(req.params.id as string, 'Admin');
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

app.post('/api/admin/projects', (req: Request, res: Response) => {
  const item = adminStore.createProject(req.body, 'Admin');
  res.json({ success: true, message: 'Proyek berhasil dibuat', data: item });
});

app.get('/api/admin/projects/:id', (req: Request, res: Response) => {
  const item = adminStore.getProjectById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/projects/:id', (req: Request, res: Response) => {
  const updated = adminStore.updateProject(req.params.id as string, req.body, 'Admin');
  if (!updated) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  res.json({ success: true, message: 'Proyek berhasil diperbarui', data: updated });
});

app.post('/api/admin/projects/:id/milestone', (req: Request, res: Response) => {
  const item = adminStore.addProjectMilestone(req.params.id as string, req.body, 'Admin');
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  res.json({ success: true, message: 'Milestone berhasil ditambahkan', data: item });
});

app.post('/api/admin/projects/:id/task', (req: Request, res: Response) => {
  const item = adminStore.addProjectTask(req.params.id as string, req.body, 'Admin');
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  res.json({ success: true, message: 'Tugas berhasil ditambahkan', data: item });
});

app.post('/api/admin/projects/:id/revision', (req: Request, res: Response) => {
  const item = adminStore.addProjectRevision(req.params.id as string, req.body, req.body.requestedBy || 'Admin');
  if (!item) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  res.json({ success: true, message: 'Revisi berhasil dicatat', data: item });
});

app.delete('/api/admin/projects/:id', (req: Request, res: Response) => {
  const ok = adminStore.deleteProject(req.params.id as string, 'Admin');
  if (!ok) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
  res.json({ success: true, message: 'Proyek berhasil dihapus' });
});

// Invoices CRUD & Payment Link Generator
app.get('/api/admin/invoices', (_req: Request, res: Response) => {
  const list = adminStore.getAllInvoices();
  res.json({ success: true, total: list.length, data: list });
});

app.post('/api/admin/invoices', (req: Request, res: Response) => {
  const item = adminStore.createInvoice(req.body, 'Admin');
  res.json({ success: true, message: 'Tagihan berhasil dibuat', data: item });
});

app.get('/api/admin/invoices/:id', (req: Request, res: Response) => {
  const item = adminStore.getInvoiceById(req.params.id as string);
  if (!item) return res.status(404).json({ success: false, error: 'Tagihan tidak ditemukan' });
  res.json({ success: true, data: item });
});

app.put('/api/admin/invoices/:id', (req: Request, res: Response) => {
  const updated = adminStore.updateInvoice(req.params.id as string, req.body, 'Admin');
  if (!updated) return res.status(404).json({ success: false, error: 'Tagihan tidak ditemukan' });
  res.json({ success: true, message: 'Tagihan berhasil diperbarui', data: updated });
});

app.delete('/api/admin/invoices/:id', (req: Request, res: Response) => {
  const ok = adminStore.deleteInvoice(req.params.id as string, 'Admin');
  if (!ok) return res.status(404).json({ success: false, error: 'Tagihan tidak ditemukan' });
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

app.post('/api/admin/calendar', (req: Request, res: Response) => {
  const event = adminStore.createEvent(req.body, 'Admin');
  res.json({ success: true, message: 'Agenda berhasil ditambahkan', data: event });
});

app.delete('/api/admin/calendar/:id', (req: Request, res: Response) => {
  const ok = adminStore.deleteEvent(req.params.id as string, 'Admin');
  if (!ok) return res.status(404).json({ success: false, error: 'Agenda tidak ditemukan' });
  res.json({ success: true, message: 'Agenda berhasil dihapus' });
});

app.get('/api/admin/documents', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getAllDocuments() });
});

app.post('/api/admin/documents', (req: Request, res: Response) => {
  const doc = adminStore.createDocument(req.body, 'Admin');
  res.json({ success: true, message: 'Dokumen berhasil diarsipkan', data: doc });
});

app.delete('/api/admin/documents/:id', (req: Request, res: Response) => {
  const ok = adminStore.deleteDocument(req.params.id as string, 'Admin');
  if (!ok) return res.status(404).json({ success: false, error: 'Dokumen tidak ditemukan' });
  res.json({ success: true, message: 'Dokumen berhasil dihapus' });
});

app.get('/api/admin/reports', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getReports() });
});

app.get('/api/admin/settings', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getSettings() });
});

app.put('/api/admin/settings', (req: Request, res: Response) => {
  const updated = adminStore.updateSettings(req.body, 'Admin');
  res.json({ success: true, message: 'Pengaturan berhasil disimpan', data: updated });
});

app.get('/api/admin/activity-logs', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getActivityLogs() });
});

// Admin Pricing Packages Management (Protected by requireAdminAuth)
const ALLOWED_PRICING_IDS = new Set<PricingTierId>(['essential', 'professional', 'business', 'enterprise']);
const ALLOWED_PRICING_CATEGORIES = new Set(['website', 'ecommerce', 'webapp', 'marketplace']);

app.get('/api/admin/pricing', (_req: Request, res: Response) => {
  res.json({ success: true, data: adminStore.getPricingPackages(true) });
});

app.put('/api/admin/pricing', (req: Request, res: Response) => {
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
  res.json({
    success: true,
    message: 'Paket layanan dan harga berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/pricing/reset', (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetPricingPackages(actor);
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

app.put('/api/admin/pricing/digital-marketing', (req: Request, res: Response) => {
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
  res.json({
    success: true,
    message: 'Paket Google Ads Management berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/pricing/digital-marketing/reset', (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetDigitalMarketingPackages(actor);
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

app.put('/api/admin/pricing/mobile-application', (req: Request, res: Response) => {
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
  res.json({
    success: true,
    message: 'Paket Mobile Application Development berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/pricing/mobile-application/reset', (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetMobileAppPackages(actor);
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

app.put('/api/admin/services', (req: Request, res: Response) => {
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
  res.json({
    success: true,
    message: 'Katalog layanan berhasil diperbarui dan diterapkan ke website publik.',
    data: updated,
  });
});

app.post('/api/admin/services/reset', (req: Request, res: Response) => {
  const actor = (req as any).adminUser?.name || (req as any).adminUser?.email || 'Admin';
  const restored = adminStore.resetServiceCatalog(actor);
  res.json({
    success: true,
    message: 'Katalog layanan berhasil dikembalikan ke konfigurasi standar.',
    data: restored,
  });
});

// ============================================================================
// 9. CLIENT PORTAL SECURE ENDPOINTS
// ============================================================================
app.post('/api/portal/login', (req: Request, res: Response) => {
  const { code } = req.body;
  if (!code) {
    return res.status(400).json({ success: false, error: 'Kode akses portal wajib diisi.' });
  }

  const client = adminStore.getClientByAccessCode(code);
  if (!client) {
    return res.status(401).json({ success: false, error: 'Kode akses portal tidak valid atau belum terdaftar.' });
  }

  // Find client projects
  const projects = adminStore.getAllProjects().filter(p => p.clientId === client.id);
  const activeProject = projects[0] || null;

  adminStore.logActivity(client.name, 'Portal', 'Login Client Portal', `Kode akses: ${code}`);

  res.json({
    success: true,
    message: 'Selamat datang di Client Portal Smart Tech!',
    client: {
      id: client.id,
      name: client.name,
      company: client.company,
      email: client.email
    },
    activeProject
  });
});

app.get('/api/portal/project/:id', (req: Request, res: Response) => {
  const project = adminStore.getProjectById(req.params.id as string);
  if (!project) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });

  // Client Data Isolation Guard: If access code is supplied or missing, verify ownership
  const portalCode = (req.headers['x-portal-code'] || req.query.code) as string;
  if (!portalCode) {
    return res.status(401).json({
      success: false,
      error: 'Autentikasi Diperlukan: Kode akses portal wajib disertakan.'
    });
  }

  const authorizedClient = adminStore.getClientByAccessCode(portalCode);
  if (!authorizedClient || authorizedClient.id !== project.clientId) {
    return res.status(403).json({
      success: false,
      error: 'Akses Ditolak: Anda tidak memiliki wewenang untuk mengakses data proyek klien lain.'
    });
  }

  // Invoices strictly for this project
  const invoices = adminStore.getAllInvoices().filter(i => i.projectId === project.id);
  // Allowed documents strictly filtered with allowedForClient
  const documents = project.files.filter(f => f.allowedForClient);

  res.json({
    success: true,
    data: {
      project,
      invoices,
      documents
    }
  });
});

app.post('/api/portal/feedback', (req: Request, res: Response) => {
  const { projectId, title, description, clientName } = req.body;
  if (!projectId || !title) {
    return res.status(400).json({ success: false, error: 'ID Proyek dan Judul Revisi wajib diisi.' });
  }

  const portalCode = (req.headers['x-portal-code'] || req.query.code) as string;
  if (portalCode) {
    const project = adminStore.getProjectById(projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });
    const authorizedClient = adminStore.getClientByAccessCode(portalCode);
    if (!authorizedClient || authorizedClient.id !== project.clientId) {
      return res.status(403).json({
        success: false,
        error: 'Akses Ditolak: Anda tidak memiliki wewenang untuk mengirim revisi untuk proyek ini.'
      });
    }
  }

  const rev = adminStore.addProjectRevision(projectId, { title, description }, clientName || 'Klien');
  if (!rev) return res.status(404).json({ success: false, error: 'Proyek tidak ditemukan' });

  res.json({ success: true, message: 'Masukan / revisi berhasil dikirim ke Technical Lead Smart Tech!', data: rev });
});

// Single Page Application / Static entry point fallback & Vite integration
const isServerless = Boolean(
  process.env.VERCEL ||
  process.env.VERCEL_ENV ||
  process.env.NOW_REGION ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.FUNCTION_NAME
);

async function initApp() {
  if (process.env.NODE_ENV !== 'test' && !isServerless) {
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd && fs.existsSync(path.join(__dirname, 'dist'))) {
      app.use(express.static(path.join(__dirname, 'dist')));
      app.get('*', (_req: Request, res: Response) => {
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

