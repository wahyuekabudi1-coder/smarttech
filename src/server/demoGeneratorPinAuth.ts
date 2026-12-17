import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  findActiveAdminAccountByEmailInPostgres,
  findDemoGeneratorSessionByTokenHashInPostgres,
  insertDemoGeneratorSessionInPostgres,
  pool,
  revokeDemoGeneratorSessionByTokenHashInPostgres,
  type PgDemoGeneratorSessionRow,
} from './db.ts';
import { adminStore } from './adminStore.ts';
import { normalizeStaffRole } from './commandPermissions.ts';
import { verifySameOriginCsrf } from './demoAccessAuth.ts';

export const DEMO_GEN_SESSION_COOKIE_NAME = 'st_demo_gen_session';
export const DEMO_GEN_SESSION_TTL_MS = 15 * 60 * 1000; // Exactly 15 minutes
export const DEMO_GEN_SESSION_TTL_SEC = Math.floor(DEMO_GEN_SESSION_TTL_MS / 1000);

export const DEMO_GEN_MAX_FAILED_ATTEMPTS = 5;
export const DEMO_GEN_VERIFY_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const DEMO_GEN_LOCKOUT_MS = 15 * 60 * 1000; // 15-minute cooldown after 5 failures

export const NEUTRAL_VERIFICATION_FAILED_MESSAGE =
  'Verifikasi gagal. Periksa kembali data yang Anda masukkan.';

export interface DemoGeneratorSessionUser {
  sid: string;
  email: string;
  name: string;
  role: string;
  iat: number;
  exp: number;
}

interface VerifyFailureState {
  timestamps: number[];
  lockedUntilMs: number;
}

// ============================================================================
// IN-MEMORY MIRROR (LOCAL/TEST FALLBACK WITHOUT POSTGRESQL & FAST IP LIMITS)
// ============================================================================
const memSessions = new Map<string, PgDemoGeneratorSessionRow>();
const verifyFailureByIp = new Map<string, VerifyFailureState>();
const endpointRateBuckets = new Map<string, number[]>();

let cachedDevSigningSecret: string | null = null;

export function resetDemoGeneratorPinTestState(): void {
  if (process.env.NODE_ENV !== 'test') return;
  memSessions.clear();
  verifyFailureByIp.clear();
  endpointRateBuckets.clear();
}

export function expireDemoGenSessionForTest(token: string): void {
  if (process.env.NODE_ENV !== 'test') return;
  const tokenHash = sha256Hex(token.trim());
  const sess = memSessions.get(tokenHash);
  if (sess) {
    sess.expiresAt = new Date(Date.now() - 10_000).toISOString();
  }
}

// ============================================================================
// CRYPTO, TIMING-SAFE PIN CHECK, AND HTTP-ONLY COOKIE HELPERS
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

/**
 * Constant-time PIN comparison using keyed HMAC-SHA256 digests so comparison
 * duration does not leak PIN length or character prefixes.
 * Never logs or exposes either PIN value.
 */
function verifyPinTimingSafe(candidatePin: string, configuredPin: string): boolean {
  const key = getSigningSecret();
  const digestA = crypto.createHmac('sha256', key).update(candidatePin, 'utf8').digest();
  const digestB = crypto.createHmac('sha256', key).update(configuredPin, 'utf8').digest();
  return digestA.length === digestB.length && crypto.timingSafeEqual(digestA, digestB);
}

export function getClientIp(req: Request): string {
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

/**
 * Extracts the session token strictly from the HttpOnly cookie.
 * Never accepts tokens from query parameters or trusts client storage flags.
 */
export function extractDemoGeneratorToken(req: Request): string | null {
  const rawCookie = req.headers.cookie;
  if (typeof rawCookie === 'string' && rawCookie.trim()) {
    for (const part of rawCookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      if (key === DEMO_GEN_SESSION_COOKIE_NAME) {
        try {
          const val = decodeURIComponent(part.slice(idx + 1).trim());
          if (val) return val;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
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
// AUTHORITATIVE ADMIN EMAIL RESOLUTION (ADMIN_EMAIL OR POSTGRESQL admin_users)
// ============================================================================

export async function resolveRegisteredAdminByEmail(rawEmail: string): Promise<{
  email: string;
  name: string;
  role: string;
} | null> {
  const clean = (rawEmail || '').trim().toLowerCase();
  if (!clean || clean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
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

  // 2. PostgreSQL `admin_users` table (direct indexed lookup, status must be active)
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

  // 3. In-memory / local AdminStore staff users (status = active) & non-production stored credential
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
// ENDPOINT & BRUTE-FORCE RATE LIMITING
// ============================================================================

export function checkDemoGeneratorEndpointRateLimit(
  req: Request,
  bucket: 'session' | 'verify' | 'logout' | 'list' | 'generate',
  maxRequests: number,
  windowMs = DEMO_GEN_VERIFY_WINDOW_MS,
  nowMs = Date.now()
): { allowed: boolean; retryAfterSec: number } {
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}`;
  const existing = (endpointRateBuckets.get(key) || []).filter((ts) => nowMs - ts < windowMs);
  if (existing.length >= maxRequests) {
    const oldest = existing[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (nowMs - oldest)) / 1000));
    endpointRateBuckets.set(key, existing);
    return { allowed: false, retryAfterSec };
  }
  existing.push(nowMs);
  endpointRateBuckets.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

function checkVerifyIpLockout(ip: string, nowMs: number): {
  locked: boolean;
  retryAfterSec: number;
} {
  const state = verifyFailureByIp.get(ip);
  if (!state) return { locked: false, retryAfterSec: 0 };

  if (state.lockedUntilMs > nowMs) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((state.lockedUntilMs - nowMs) / 1000)),
    };
  }

  const fresh = state.timestamps.filter((ts) => nowMs - ts < DEMO_GEN_VERIFY_WINDOW_MS);
  state.timestamps = fresh;
  state.lockedUntilMs = 0;
  if (fresh.length === 0) {
    verifyFailureByIp.delete(ip);
  }
  return { locked: false, retryAfterSec: 0 };
}

function recordVerifyFailure(ip: string, nowMs: number): {
  failedCount: number;
  lockedNow: boolean;
  retryAfterSec: number;
} {
  const existing = verifyFailureByIp.get(ip) || { timestamps: [], lockedUntilMs: 0 };
  const fresh = existing.timestamps.filter((ts) => nowMs - ts < DEMO_GEN_VERIFY_WINDOW_MS);
  fresh.push(nowMs);
  existing.timestamps = fresh;

  if (fresh.length >= DEMO_GEN_MAX_FAILED_ATTEMPTS) {
    existing.lockedUntilMs = nowMs + DEMO_GEN_LOCKOUT_MS;
    verifyFailureByIp.set(ip, existing);
    return {
      failedCount: fresh.length,
      lockedNow: true,
      retryAfterSec: Math.ceil(DEMO_GEN_LOCKOUT_MS / 1000),
    };
  }

  verifyFailureByIp.set(ip, existing);
  return {
    failedCount: fresh.length,
    lockedNow: false,
    retryAfterSec: 0,
  };
}

function clearVerifyFailuresForIp(ip: string): void {
  verifyFailureByIp.delete(ip);
}

// ============================================================================
// STEP 1: VERIFY REGISTERED ADMIN EMAIL + DEMO_GENERATOR_PIN -> 15-MIN SESSION
// ============================================================================

export async function verifyDemoGeneratorCredentials(params: {
  email: string;
  pin: string;
  req: Request;
  res: Response;
  requestId: string;
  nowMs?: number;
}): Promise<{
  success: boolean;
  statusCode: number;
  code?: string;
  error?: string;
  retryAfterSec?: number;
  session?: {
    email: string;
    name: string;
    role: string;
    expiresAt: string;
    expiresInSec: number;
  };
}> {
  const nowMs = params.nowMs ?? Date.now();
  const ip = getClientIp(params.req);

  // 1. Check strict per-IP brute-force lockout before processing credentials
  const lockout = checkVerifyIpLockout(ip, nowMs);
  if (lockout.locked) {
    return {
      success: false,
      statusCode: 429,
      code: 'VERIFY_RATE_LIMITED',
      retryAfterSec: lockout.retryAfterSec,
      error: `Terlalu banyak percobaan verifikasi gagal. Silakan coba lagi dalam ${Math.ceil(lockout.retryAfterSec / 60)} menit.`,
    };
  }

  // 2. Ensure DEMO_GENERATOR_PIN is configured on the server (NO default or hardcoded PIN)
  const configuredPin = (process.env.DEMO_GENERATOR_PIN || '').trim();
  if (!configuredPin) {
    console.error('[DemoGenPIN] Configuration missing: DEMO_GENERATOR_PIN is not set.', {
      requestId: params.requestId,
    });
    return {
      success: false,
      statusCode: 503,
      code: 'DEMO_GENERATOR_PIN_NOT_CONFIGURED',
      error:
        'Konfigurasi PIN generator belum tersedia di server. Administrator wajib mengatur environment variable DEMO_GENERATOR_PIN terlebih dahulu.',
    };
  }

  // 3. Validate request payload shape
  const cleanEmail = (params.email || '').trim().toLowerCase();
  const candidatePin = (params.pin || '').trim();
  if (
    !cleanEmail ||
    cleanEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
    !candidatePin ||
    candidatePin.length > 128
  ) {
    return {
      success: false,
      statusCode: 400,
      code: 'INVALID_INPUT',
      error: 'Masukkan email Admin dan PIN rahasia generator dengan benar.',
    };
  }

  // 4. Evaluate BOTH admin email lookup AND timing-safe PIN check unconditionally
  //    so response time and error payload never disclose which factor failed.
  const [adminAccount, pinMatched] = await Promise.all([
    resolveRegisteredAdminByEmail(cleanEmail),
    Promise.resolve(verifyPinTimingSafe(candidatePin, configuredPin)),
  ]);

  if (!adminAccount || !pinMatched) {
    const failInfo = recordVerifyFailure(ip, nowMs);
    // Log failed attempt securely WITHOUT ever logging the PIN
    console.warn('[DemoGenPIN] Failed verification attempt:', {
      requestId: params.requestId,
      ip,
      emailHash: sha256Hex(cleanEmail).slice(0, 12),
      failedAttemptsInWindow: failInfo.failedCount,
      locked: failInfo.lockedNow,
    });

    // Progressive anti-brute-force delay on repeated failures
    if (failInfo.failedCount >= 3) {
      const delayMs = process.env.NODE_ENV === 'test' ? 10 : Math.min(800, failInfo.failedCount * 150);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    if (failInfo.lockedNow) {
      return {
        success: false,
        statusCode: 429,
        code: 'VERIFY_RATE_LIMITED',
        retryAfterSec: failInfo.retryAfterSec,
        error: `Terlalu banyak percobaan verifikasi gagal. Akses verifikasi ditunda selama ${Math.ceil(failInfo.retryAfterSec / 60)} menit.`,
      };
    }

    return {
      success: false,
      statusCode: 401,
      code: 'VERIFICATION_FAILED',
      error: NEUTRAL_VERIFICATION_FAILED_MESSAGE,
    };
  }

  // 5. Verification succeeded — clear IP failure counter & issue 15-minute signed session
  clearVerifyFailuresForIp(ip);
  const nowIso = new Date(nowMs).toISOString();
  const { rawToken, tokenHash, payload } = buildSignedDemoGenToken({
    email: adminAccount.email,
    name: adminAccount.name,
    role: adminAccount.role,
    nowMs,
  });

  const sessionExpiresIso = new Date(payload.exp).toISOString();
  const sessionRow: PgDemoGeneratorSessionRow = {
    id: payload.sid,
    adminEmail: payload.email,
    adminName: payload.name,
    adminRole: payload.role,
    tokenHash,
    authMethod: 'pin',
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

  // Deliver token exclusively via HttpOnly cookie (never in JSON body)
  setDemoGeneratorSessionCookie(params.req, params.res, rawToken);

  return {
    success: true,
    statusCode: 200,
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
// STEP 2: VALIDATE & REVOKE 15-MINUTE SESSION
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
  const token = extractDemoGeneratorToken(req);
  if (!token) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_AUTH_REQUIRED',
      error: 'Verifikasi email Admin dan PIN diperlukan sebelum menggunakan Generate Demo Code.',
    };
  }

  const parsed = parseSignedDemoGenToken(token);
  if (!parsed) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_INVALID',
      error: 'Sesi verifikasi tidak valid. Silakan masukkan email Admin dan PIN kembali.',
    };
  }

  if (nowMs >= parsed.exp) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_EXPIRED',
      error: 'Sesi verifikasi 15 menit telah berakhir. Silakan masukkan email Admin dan PIN kembali.',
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
      error: 'Sesi verifikasi tidak ditemukan. Silakan verifikasi kembali.',
    };
  }

  if (stored.revokedAt) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_REVOKED',
      error: 'Sesi verifikasi telah diakhiri. Silakan verifikasi kembali.',
    };
  }

  const dbExpiresMs = Date.parse(stored.expiresAt);
  if (!Number.isFinite(dbExpiresMs) || nowMs >= dbExpiresMs) {
    return {
      valid: false,
      statusCode: 401,
      code: 'DEMO_GEN_SESSION_EXPIRED',
      error: 'Sesi verifikasi 15 menit telah berakhir. Silakan masukkan email Admin dan PIN kembali.',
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
  const token = extractDemoGeneratorToken(req);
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
 * 15-minute Admin Email + PIN verified temporary session.
 */
export async function requireDemoGeneratorSession(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    res.setHeader('Cache-Control', 'no-store');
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
          'Sesi verifikasi tidak aktif. Silakan masukkan email Admin dan PIN terlebih dahulu.',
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
