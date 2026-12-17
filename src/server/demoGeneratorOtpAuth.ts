import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  consumeDemoGeneratorOtpAtomicallyInPostgres,
  countRecentDemoGeneratorOtpsInPostgres,
  deleteDemoGeneratorOtpInPostgres,
  ensureDemoGeneratorOtpTables,
  findActiveAdminAccountByEmailInPostgres,
  findDemoGeneratorSessionByTokenHashInPostgres,
  getLatestDemoGeneratorOtpForEmailInPostgres,
  incrementDemoGeneratorOtpAttemptsInPostgres,
  insertDemoGeneratorOtpInPostgres,
  insertDemoGeneratorSessionInPostgres,
  markDemoGeneratorOtpExpiredInPostgres,
  pool,
  revokeDemoGeneratorSessionByTokenHashInPostgres,
  supersedeActiveDemoGeneratorOtpsInPostgres,
  type PgDemoGeneratorOtpRow,
  type PgDemoGeneratorSessionRow,
} from './db.ts';
import { adminStore } from './adminStore.ts';
import {
  getOtpEmailProviderStatus,
  sendDemoGeneratorOtpEmail,
} from './emailService.ts';
import { normalizeStaffRole } from './commandPermissions.ts';
import { verifySameOriginCsrf } from './demoAccessAuth.ts';

export const DEMO_GEN_SESSION_COOKIE_NAME = 'st_demo_gen_session';
export const DEMO_GEN_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const DEMO_GEN_OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const DEMO_GEN_OTP_MAX_ATTEMPTS = 5;
export const DEMO_GEN_SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const DEMO_GEN_SESSION_TTL_SEC = Math.floor(DEMO_GEN_SESSION_TTL_MS / 1000);

const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_OTP_REQUESTS_PER_WINDOW = 5;
const MAX_OTP_VERIFIES_PER_WINDOW = 10;

export const NEUTRAL_OTP_REQUEST_MESSAGE =
  'Jika email tersebut terdaftar sebagai akun Admin Dashboard, kode OTP 6 digit telah dikirim. Periksa kotak masuk atau folder spam Anda.';

export interface DemoGeneratorSessionUser {
  sid: string;
  email: string;
  name: string;
  role: string;
  iat: number;
  exp: number;
}

// ============================================================================
// IN-MEMORY MIRROR (FOR LOCAL / TEST WITHOUT POSTGRESQL & FAST IP RATE LIMITS)
// ============================================================================
const memOtps: PgDemoGeneratorOtpRow[] = [];
const memSessions = new Map<string, PgDemoGeneratorSessionRow>();
const ipRequestBuckets = new Map<string, number[]>();
const emailRequestBuckets = new Map<string, number[]>();
const ipVerifyBuckets = new Map<string, number[]>();

let cachedDevSigningSecret: string | null = null;

export function resetDemoGeneratorOtpTestState(): void {
  if (process.env.NODE_ENV !== 'test') return;
  memOtps.length = 0;
  memSessions.clear();
  ipRequestBuckets.clear();
  emailRequestBuckets.clear();
  ipVerifyBuckets.clear();
}

export function expireLatestDemoGenOtpForTest(email: string): void {
  if (process.env.NODE_ENV !== 'test') return;
  const clean = email.trim().toLowerCase();
  const found = memOtps.find((o) => o.adminEmail === clean && o.status === 'ACTIVE');
  if (found) {
    found.expiresAt = new Date(Date.now() - 10_000).toISOString();
  }
}

export function expireDemoGenSessionForTest(token: string): void {
  if (process.env.NODE_ENV !== 'test') return;
  const tokenHash = sha256Hex(token.trim());
  const sess = memSessions.get(tokenHash);
  if (sess) {
    sess.expiresAt = new Date(Date.now() - 10_000).toISOString();
  }
}

export function clearDemoGenCooldownForTest(email: string): void {
  if (process.env.NODE_ENV !== 'test') return;
  const clean = email.trim().toLowerCase();
  for (const o of memOtps) {
    if (o.adminEmail === clean) {
      o.createdAt = new Date(Date.now() - DEMO_GEN_OTP_RESEND_COOLDOWN_MS - 5000).toISOString();
    }
  }
  emailRequestBuckets.delete(clean);
}

// ============================================================================
// CRYPTO & COOKIE HELPERS
// ============================================================================

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function getSigningSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 32) {
    return envSecret;
  }
  const nodeEnv = (process.env.NODE_ENV || '').trim().toLowerCase();
  const vercelEnv = (process.env.VERCEL_ENV || '').trim().toLowerCase();
  if (nodeEnv === 'production' || vercelEnv === 'production') {
    throw new Error('SESSION_SECRET wajib dikonfigurasi pada server Production.');
  }
  if (!cachedDevSigningSecret) {
    cachedDevSigningSecret = adminStore.getOrCreateAdminSigningSecret();
  }
  return cachedDevSigningSecret;
}

function hashOtpCode(otpCode: string, salt: string): string {
  return crypto.scryptSync(otpCode, salt, 32).toString('hex');
}

function verifyOtpHash(otpCode: string, salt: string, storedHash: string): boolean {
  try {
    const derived = Buffer.from(hashOtpCode(otpCode, salt), 'hex');
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const xfSsl = String(req.headers['x-forwarded-ssl'] || '').toLowerCase();
  const reqProto = String(req.protocol || '').toLowerCase();
  return xfProto.includes('https') || xfSsl === 'on' || reqProto === 'https' || Boolean(req.secure);
}

export function setDemoGeneratorSessionCookie(req: Request, res: Response, token: string): void {
  const expiresHttpDate = new Date(Date.now() + DEMO_GEN_SESSION_TTL_MS).toUTCString();
  const baseAttrs = `Path=/; Max-Age=${DEMO_GEN_SESSION_TTL_SEC}; Expires=${expiresHttpDate}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${DEMO_GEN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append(
      'Set-Cookie',
      `${DEMO_GEN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; SameSite=Lax`
    );
  }
}

export function clearDemoGeneratorSessionCookie(req: Request, res: Response): void {
  const expiredDate = 'Thu, 01 Jan 1970 00:00:00 GMT';
  const baseAttrs = `Path=/; Max-Age=0; Expires=${expiredDate}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${DEMO_GEN_SESSION_COOKIE_NAME}=; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append(
      'Set-Cookie',
      `${DEMO_GEN_SESSION_COOKIE_NAME}=; ${baseAttrs}; SameSite=Lax`
    );
  }
}

export function extractDemoGeneratorToken(req: Request): {
  token: string | null;
  source: 'cookie' | 'bearer' | null;
} {
  const rawCookie = req.headers.cookie;
  if (typeof rawCookie === 'string' && rawCookie.trim()) {
    for (const part of rawCookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      if (key === DEMO_GEN_SESSION_COOKIE_NAME) {
        const val = decodeURIComponent(part.slice(idx + 1).trim());
        if (val) return { token: val, source: 'cookie' };
      }
    }
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }
  return { token: null, source: null };
}

function buildSignedDemoGenToken(params: {
  email: string;
  name: string;
  role: string;
  nowMs: number;
}): { rawToken: string; tokenHash: string; payload: DemoGeneratorSessionUser } {
  const secret = getSigningSecret();
  const sid = `dgs_${crypto.randomBytes(16).toString('hex')}`;
  const nonce = crypto.randomBytes(24).toString('base64url');
  const payload: DemoGeneratorSessionUser = {
    sid,
    email: params.email,
    name: params.name,
    role: params.role,
    iat: params.nowMs,
    exp: params.nowMs + DEMO_GEN_SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const body = `${encodedPayload}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const rawToken = `${body}.${sig}`;
  return {
    rawToken,
    tokenHash: sha256Hex(rawToken),
    payload,
  };
}

function parseSignedDemoGenToken(token: string): DemoGeneratorSessionUser | null {
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3) return null;
    const [encodedPayload, nonce, sig] = parts;
    if (!encodedPayload || !nonce || !sig) return null;
    const secret = getSigningSecret();
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${encodedPayload}.${nonce}`)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.email !== 'string' || typeof decoded.exp !== 'number') {
      return null;
    }
    return decoded as DemoGeneratorSessionUser;
  } catch {
    return null;
  }
}

// ============================================================================
// AUTHORITATIVE ADMIN DASHBOARD EMAIL RESOLUTION (ZERO ARBITRARY EMAILS)
// ============================================================================

export async function resolveRegisteredAdminByEmail(rawEmail: string): Promise<{
  email: string;
  name: string;
  role: string;
} | null> {
  const clean = (rawEmail || '').trim().toLowerCase();
  if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return null;
  }

  // 1. Primary configured Admin Dashboard email from environment variable (ADMIN_EMAIL)
  const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (envAdminEmail && clean === envAdminEmail) {
    return {
      email: envAdminEmail,
      name: 'Admin Smart Tech',
      role: 'SUPER_ADMIN',
    };
  }

  // 2. PostgreSQL `admin_users` table (direct indexed lookup, no full app_state hydration)
  if (pool) {
    const pgAdmin = await findActiveAdminAccountByEmailInPostgres(clean);
    if (pgAdmin) {
      if (pgAdmin.status.toLowerCase() !== 'active') {
        return null;
      }
      const normalizedRole = normalizeStaffRole(pgAdmin.role);
      if (!normalizedRole) {
        return null;
      }
      return {
        email: pgAdmin.email,
        name: pgAdmin.name || 'Admin Smart Tech',
        role: normalizedRole,
      };
    }
  }

  // 3. In-memory / local AdminStore staff users & non-production stored credential
  const localStaff = adminStore.findStaffUserByEmail(clean);
  if (localStaff && localStaff.status === 'active') {
    const normalizedRole = normalizeStaffRole(localStaff.role);
    if (normalizedRole) {
      return {
        email: localStaff.email.trim().toLowerCase(),
        name: localStaff.name || 'Admin Smart Tech',
        role: normalizedRole,
      };
    }
  }

  const isProd =
    (process.env.NODE_ENV || '').toLowerCase() === 'production' ||
    (process.env.VERCEL_ENV || '').toLowerCase() === 'production';
  if (!isProd) {
    const storedCred = adminStore.getAdminCredential();
    if (storedCred?.email && storedCred.email.trim().toLowerCase() === clean) {
      return {
        email: storedCred.email.trim().toLowerCase(),
        name: storedCred.name || 'Admin Smart Tech',
        role: 'SUPER_ADMIN',
      };
    }
  }

  return null;
}

// ============================================================================
// RATE LIMIT HELPERS
// ============================================================================

function checkSlidingWindow(
  bucketMap: Map<string, number[]>,
  key: string,
  maxRequests: number,
  nowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const existing = (bucketMap.get(key) || []).filter((ts) => nowMs - ts < RATE_WINDOW_MS);
  if (existing.length >= maxRequests) {
    const oldest = existing[0];
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (nowMs - oldest)) / 1000));
    bucketMap.set(key, existing);
    return { allowed: false, retryAfterSec };
  }
  existing.push(nowMs);
  bucketMap.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

// ============================================================================
// STEP 1: REQUEST 6-DIGIT EMAIL OTP
// ============================================================================

export async function requestDemoGeneratorOtp(params: {
  email: string;
  req: Request;
  nowMs?: number;
}): Promise<{
  success: boolean;
  statusCode: number;
  code?: string;
  message?: string;
  error?: string;
  resendCooldownSec?: number;
  otpExpiresInSec?: number;
  provider?: string;
}> {
  const cleanEmail = (params.email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      success: false,
      statusCode: 400,
      code: 'INVALID_EMAIL',
      error: 'Masukkan alamat email Admin yang valid.',
    };
  }

  // Fail fast before checking account existence if email provider is not configured at all
  const providerStatus = getOtpEmailProviderStatus();
  if (!providerStatus.configured) {
    return {
      success: false,
      statusCode: 503,
      code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
      error:
        'Layanan pengiriman email OTP belum dikonfigurasi pada server. Hubungi administrator sistem untuk mengaktifkan RESEND_API_KEY atau SMTP.',
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  const ip = getClientIp(params.req);

  // Per-IP & per-email sliding-window rate limit (protects both registered & unregistered probes)
  const ipLimit = checkSlidingWindow(ipRequestBuckets, ip, MAX_OTP_REQUESTS_PER_WINDOW, nowMs);
  if (!ipLimit.allowed) {
    return {
      success: false,
      statusCode: 429,
      code: 'RATE_LIMITED',
      resendCooldownSec: ipLimit.retryAfterSec,
      error: `Terlalu banyak permintaan OTP. Silakan coba kembali dalam ${ipLimit.retryAfterSec} detik.`,
    };
  }
  const emailLimit = checkSlidingWindow(
    emailRequestBuckets,
    cleanEmail,
    MAX_OTP_REQUESTS_PER_WINDOW,
    nowMs
  );
  if (!emailLimit.allowed) {
    return {
      success: false,
      statusCode: 429,
      code: 'RATE_LIMITED',
      resendCooldownSec: emailLimit.retryAfterSec,
      error: `Terlalu banyak permintaan OTP untuk email ini. Silakan tunggu ${emailLimit.retryAfterSec} detik.`,
    };
  }

  // Match strictly against registered Admin Dashboard accounts
  const adminAccount = await resolveRegisteredAdminByEmail(cleanEmail);
  if (!adminAccount) {
    // Anti-enumeration: do NOT send email, do NOT create OTP, return neutral public response
    return {
      success: true,
      statusCode: 200,
      message: NEUTRAL_OTP_REQUEST_MESSAGE,
      resendCooldownSec: Math.floor(DEMO_GEN_OTP_RESEND_COOLDOWN_MS / 1000),
      otpExpiresInSec: Math.floor(DEMO_GEN_OTP_TTL_MS / 1000),
    };
  }

  // Distributed PostgreSQL rate limit & resend cooldown check
  if (pool) {
    await ensureDemoGeneratorOtpTables();
    const recentCounts = await countRecentDemoGeneratorOtpsInPostgres({
      email: adminAccount.email,
      ipAddress: ip,
      windowMinutes: 15,
    });
    if (
      recentCounts.byEmail >= MAX_OTP_REQUESTS_PER_WINDOW ||
      recentCounts.byIp >= MAX_OTP_REQUESTS_PER_WINDOW
    ) {
      return {
        success: false,
        statusCode: 429,
        code: 'RATE_LIMITED',
        resendCooldownSec: 60,
        error: 'Batas permintaan OTP tercapai. Silakan coba kembali beberapa menit lagi.',
      };
    }

    const latestOtp = await getLatestDemoGeneratorOtpForEmailInPostgres(adminAccount.email);
    if (latestOtp) {
      const elapsed = nowMs - Date.parse(latestOtp.createdAt);
      if (elapsed >= 0 && elapsed < DEMO_GEN_OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.max(1, Math.ceil((DEMO_GEN_OTP_RESEND_COOLDOWN_MS - elapsed) / 1000));
        return {
          success: false,
          statusCode: 429,
          code: 'RESEND_COOLDOWN',
          resendCooldownSec: waitSec,
          error: `Mohon tunggu ${waitSec} detik sebelum meminta kode OTP baru.`,
        };
      }
    }
  } else {
    const latestMem = memOtps.find((o) => o.adminEmail === adminAccount.email);
    if (latestMem) {
      const elapsed = nowMs - Date.parse(latestMem.createdAt);
      if (elapsed >= 0 && elapsed < DEMO_GEN_OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.max(1, Math.ceil((DEMO_GEN_OTP_RESEND_COOLDOWN_MS - elapsed) / 1000));
        return {
          success: false,
          statusCode: 429,
          code: 'RESEND_COOLDOWN',
          resendCooldownSec: waitSec,
          error: `Mohon tunggu ${waitSec} detik sebelum meminta kode OTP baru.`,
        };
      }
    }
  }

  // Generate cryptographic 6-digit OTP and salted scrypt hash
  const otpCode = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const otpSalt = crypto.randomBytes(16).toString('hex');
  const otpHash = hashOtpCode(otpCode, otpSalt);
  const otpId = `OTP-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + DEMO_GEN_OTP_TTL_MS).toISOString();

  const record: PgDemoGeneratorOtpRow = {
    id: otpId,
    adminEmail: adminAccount.email, // strictly canonical DB/config email
    adminName: adminAccount.name,
    adminRole: adminAccount.role,
    otpHash,
    otpSalt,
    attempts: 0,
    maxAttempts: DEMO_GEN_OTP_MAX_ATTEMPTS,
    status: 'ACTIVE',
    ipAddress: ip,
    expiresAt,
    createdAt,
  };

  if (pool) {
    await supersedeActiveDemoGeneratorOtpsInPostgres(adminAccount.email);
    await insertDemoGeneratorOtpInPostgres(record);
  } else {
    for (const o of memOtps) {
      if (o.adminEmail === adminAccount.email && o.status === 'ACTIVE') {
        o.status = 'SUPERSEDED';
      }
    }
    memOtps.unshift(record);
  }

  // Dispatch real email via Resend / SMTP — NEVER assume sent without provider confirmation
  const dispatch = await sendDemoGeneratorOtpEmail({
    to: adminAccount.email,
    adminName: adminAccount.name,
    otpCode,
    expiresMinutes: Math.floor(DEMO_GEN_OTP_TTL_MS / 60000),
  });

  if (!dispatch.success || dispatch.status !== 'sent') {
    // Clean up unsent OTP record so it cannot linger or block cooldown unfairly
    if (pool) {
      await deleteDemoGeneratorOtpInPostgres(otpId).catch(() => undefined);
    } else {
      const idx = memOtps.findIndex((o) => o.id === otpId);
      if (idx !== -1) memOtps.splice(idx, 1);
    }

    console.error('[DemoGenOTP] Email delivery failed:', {
      provider: dispatch.provider,
      status: dispatch.status,
      error: dispatch.error,
    });

    return {
      success: false,
      statusCode: 503,
      code: dispatch.status === 'not_configured' ? 'EMAIL_PROVIDER_NOT_CONFIGURED' : 'EMAIL_DELIVERY_FAILED',
      provider: dispatch.provider,
      error:
        dispatch.status === 'not_configured'
          ? 'Layanan email OTP belum dikonfigurasi pada server. Hubungi administrator sistem.'
          : 'Gagal mengirim kode OTP ke email Admin. Pastikan layanan email aktif lalu coba lagi.',
    };
  }

  return {
    success: true,
    statusCode: 200,
    message: NEUTRAL_OTP_REQUEST_MESSAGE,
    resendCooldownSec: Math.floor(DEMO_GEN_OTP_RESEND_COOLDOWN_MS / 1000),
    otpExpiresInSec: Math.floor(DEMO_GEN_OTP_TTL_MS / 1000),
    provider: dispatch.provider,
  };
}

// ============================================================================
// STEP 2: VERIFY 6-DIGIT OTP & ISSUE 15-MINUTE TEMPORARY SESSION
// ============================================================================

export async function verifyDemoGeneratorOtp(params: {
  email: string;
  otp: string;
  req: Request;
  res: Response;
  nowMs?: number;
}): Promise<{
  success: boolean;
  statusCode: number;
  code?: string;
  error?: string;
  remainingAttempts?: number;
  token?: string;
  session?: {
    email: string;
    name: string;
    role: string;
    expiresAt: string;
    expiresInSec: number;
  };
}> {
  const cleanEmail = (params.email || '').trim().toLowerCase();
  const cleanOtp = (params.otp || '').replace(/\s+/g, '').trim();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      success: false,
      statusCode: 400,
      code: 'INVALID_EMAIL',
      error: 'Masukkan alamat email Admin yang valid.',
    };
  }
  if (!/^\d{6}$/.test(cleanOtp)) {
    return {
      success: false,
      statusCode: 400,
      code: 'INVALID_OTP_FORMAT',
      error: 'Kode OTP harus berupa 6 digit angka.',
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const ip = getClientIp(params.req);

  const verifyLimit = checkSlidingWindow(ipVerifyBuckets, ip, MAX_OTP_VERIFIES_PER_WINDOW, nowMs);
  if (!verifyLimit.allowed) {
    return {
      success: false,
      statusCode: 429,
      code: 'VERIFY_RATE_LIMITED',
      error: `Terlalu banyak percobaan verifikasi OTP. Silakan tunggu ${verifyLimit.retryAfterSec} detik.`,
    };
  }

  // Fetch latest OTP for this email
  const latestOtp = pool
    ? await getLatestDemoGeneratorOtpForEmailInPostgres(cleanEmail)
    : memOtps.find((o) => o.adminEmail === cleanEmail) || null;

  if (!latestOtp) {
    return {
      success: false,
      statusCode: 401,
      code: 'OTP_INVALID',
      error: 'Kode OTP tidak valid atau belum diminta. Silakan periksa kembali atau kirim ulang OTP.',
    };
  }

  if (latestOtp.status === 'USED') {
    return {
      success: false,
      statusCode: 409,
      code: 'OTP_ALREADY_USED',
      error: 'Kode OTP sudah digunakan. Silakan minta kode OTP baru.',
    };
  }

  if (latestOtp.status === 'LOCKED' || latestOtp.attempts >= latestOtp.maxAttempts) {
    return {
      success: false,
      statusCode: 429,
      code: 'OTP_LOCKED',
      error: 'Batas percobaan verifikasi OTP telah tercapai. Silakan minta kode OTP baru.',
    };
  }

  if (latestOtp.status === 'SUPERSEDED') {
    return {
      success: false,
      statusCode: 401,
      code: 'OTP_SUPERSEDED',
      error: 'Kode OTP ini sudah digantikan oleh kode terbaru. Gunakan kode OTP terakhir yang dikirim.',
    };
  }

  const expiresMs = Date.parse(latestOtp.expiresAt);
  if (latestOtp.status === 'EXPIRED' || !Number.isFinite(expiresMs) || nowMs >= expiresMs) {
    if (pool) {
      await markDemoGeneratorOtpExpiredInPostgres(latestOtp.id).catch(() => undefined);
    } else {
      latestOtp.status = 'EXPIRED';
    }
    return {
      success: false,
      statusCode: 410,
      code: 'OTP_EXPIRED',
      error: 'Kode OTP telah kedaluwarsa (batas 5 menit). Silakan minta kode OTP baru.',
    };
  }

  // Verify hash using constant-time comparison
  const isMatch = verifyOtpHash(cleanOtp, latestOtp.otpSalt, latestOtp.otpHash);
  if (!isMatch) {
    let attempts = latestOtp.attempts + 1;
    let locked = attempts >= latestOtp.maxAttempts;
    if (pool) {
      const inc = await incrementDemoGeneratorOtpAttemptsInPostgres(
        latestOtp.id,
        latestOtp.maxAttempts
      );
      attempts = inc.attempts;
      locked = inc.locked;
    } else {
      latestOtp.attempts = attempts;
      if (locked) latestOtp.status = 'LOCKED';
    }
    const remainingAttempts = Math.max(0, latestOtp.maxAttempts - attempts);
    return {
      success: false,
      statusCode: locked ? 429 : 401,
      code: locked ? 'OTP_LOCKED' : 'OTP_INVALID',
      remainingAttempts,
      error: locked
        ? 'Kode OTP salah dan batas percobaan telah habis. Silakan minta kode OTP baru.'
        : `Kode OTP salah. Sisa percobaan: ${remainingAttempts} kali.`,
    };
  }

  // Atomically consume OTP (single-use concurrency guarantee)
  let consumed = false;
  if (pool) {
    consumed = await consumeDemoGeneratorOtpAtomicallyInPostgres(latestOtp.id, nowIso);
  } else {
    if (latestOtp.status === 'ACTIVE' && nowMs < Date.parse(latestOtp.expiresAt)) {
      latestOtp.status = 'USED';
      latestOtp.usedAt = nowIso;
      consumed = true;
    }
  }

  if (!consumed) {
    return {
      success: false,
      statusCode: 409,
      code: 'OTP_ALREADY_USED',
      error: 'Kode OTP sudah digunakan atau telah kedaluwarsa. Silakan minta kode OTP baru.',
    };
  }

  // Issue 15-minute backend-verified temporary session
  const { rawToken, tokenHash, payload } = buildSignedDemoGenToken({
    email: latestOtp.adminEmail,
    name: latestOtp.adminName,
    role: latestOtp.adminRole,
    nowMs,
  });

  const sessionExpiresIso = new Date(payload.exp).toISOString();
  const sessionRow: PgDemoGeneratorSessionRow = {
    id: payload.sid,
    adminEmail: payload.email,
    adminName: payload.name,
    adminRole: payload.role,
    tokenHash,
    otpId: latestOtp.id,
    ipAddress: ip,
    userAgent: String(params.req.headers['user-agent'] || '').slice(0, 250),
    expiresAt: sessionExpiresIso,
    createdAt: nowIso,
    lastUsedAt: nowIso,
  };

  if (pool) {
    await insertDemoGeneratorSessionInPostgres(sessionRow);
  } else {
    memSessions.set(tokenHash, sessionRow);
  }

  setDemoGeneratorSessionCookie(params.req, params.res, rawToken);

  return {
    success: true,
    statusCode: 200,
    token: rawToken,
    session: {
      email: payload.email,
      name: payload.name,
      role: payload.role,
      expiresAt: sessionExpiresIso,
      expiresInSec: DEMO_GEN_SESSION_TTL_SEC,
    },
  };
}

// ============================================================================
// STEP 3: VALIDATE & REVOKE 15-MINUTE VERIFICATION SESSION
// ============================================================================

export async function verifyDemoGeneratorSessionRequest(
  req: Request,
  nowMs = Date.now()
): Promise<{
  valid: boolean;
  statusCode?: number;
  code?: string;
  error?: string;
  session?: DemoGeneratorSessionUser;
  remainingSec?: number;
  expiresAt?: string;
}> {
  const { token } = extractDemoGeneratorToken(req);
  if (!token) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_AUTH_REQUIRED',
      error: 'Verifikasi email OTP diperlukan sebelum menggunakan Generate Demo Code.',
    };
  }

  const parsed = parseSignedDemoGenToken(token);
  if (!parsed) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_INVALID',
      error: 'Sesi verifikasi tidak valid. Silakan verifikasi email Admin kembali.',
    };
  }

  if (nowMs >= parsed.exp) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_EXPIRED',
      error: 'Sesi verifikasi 15 menit telah berakhir. Silakan verifikasi email Admin kembali.',
    };
  }

  const tokenHash = sha256Hex(token.trim());
  const stored = pool
    ? await findDemoGeneratorSessionByTokenHashInPostgres(tokenHash)
    : memSessions.get(tokenHash) || null;

  if (!stored) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_INVALID',
      error: 'Sesi verifikasi tidak ditemukan. Silakan verifikasi email Admin kembali.',
    };
  }

  if (stored.revokedAt) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_REVOKED',
      error: 'Sesi verifikasi telah diakhiri. Silakan verifikasi email Admin kembali.',
    };
  }

  const dbExpiresMs = Date.parse(stored.expiresAt);
  if (!Number.isFinite(dbExpiresMs) || nowMs >= dbExpiresMs) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_EXPIRED',
      error: 'Sesi verifikasi 15 menit telah berakhir. Silakan verifikasi email Admin kembali.',
    };
  }

  const remainingSec = Math.max(0, Math.floor((dbExpiresMs - nowMs) / 1000));
  return {
    valid: true,
    session: {
      sid: stored.id,
      email: stored.adminEmail,
      name: stored.adminName,
      role: stored.adminRole,
      iat: parsed.iat,
      exp: dbExpiresMs,
    },
    remainingSec,
    expiresAt: stored.expiresAt,
  };
}

export async function revokeDemoGeneratorSessionRequest(req: Request, res: Response): Promise<void> {
  const { token } = extractDemoGeneratorToken(req);
  if (token) {
    const tokenHash = sha256Hex(token.trim());
    if (pool) {
      await revokeDemoGeneratorSessionByTokenHashInPostgres(tokenHash).catch(() => undefined);
    } else {
      const existing = memSessions.get(tokenHash);
      if (existing) existing.revokedAt = new Date().toISOString();
    }
  }
  clearDemoGeneratorSessionCookie(req, res);
}

/**
 * Express middleware protecting Demo Code Generator routes strictly via the
 * 15-minute Email-OTP verified temporary session (replaces old Owner Dashboard login).
 */
export async function requireDemoGeneratorSession(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const requestId = String((req as any).ownerDemoRequestId || '');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      if (!verifySameOriginCsrf(req)) {
        res.status(403).json({
          success: false,
          requestId,
          code: 'CSRF_REJECTED',
          error: 'Permintaan ditolak oleh verifikasi keamanan origin.',
        });
        return;
      }
    }

    const result = await verifyDemoGeneratorSessionRequest(req);
    if (!result.valid || !result.session) {
      res.status(result.statusCode || 401).json({
        success: false,
        requestId,
        code: result.code || 'DEMO_GEN_AUTH_REQUIRED',
        error:
          result.error ||
          'Sesi verifikasi tidak aktif. Silakan verifikasi email Admin terlebih dahulu.',
      });
      return;
    }

    (req as any).demoGenSession = result.session;
    (req as any).demoGenSessionMeta = {
      expiresAt: result.expiresAt,
      remainingSec: result.remainingSec,
    };
    next();
  } catch (err) {
    next(err);
  }
}
