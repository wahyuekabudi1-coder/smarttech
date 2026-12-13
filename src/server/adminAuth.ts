import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { pool, ensureAdminSessionsTable, isServerlessRuntime } from './db.ts';
import { adminStore, type StoredAdminSession } from './adminStore.ts';

export interface AdminUserSession {
  sid: string;
  email: string;
  name: string;
  role: 'admin';
  iat: number;
  exp: number;
}

export type AdminAuthErrorCode =
  | 'ADMIN_AUTH_REQUIRED'
  | 'ADMIN_SESSION_INVALID'
  | 'ADMIN_SESSION_EXPIRED'
  | 'ADMIN_SESSION_REVOKED'
  | 'ADMIN_CSRF_INVALID'
  | 'SESSION_SECRET_NOT_CONFIGURED'
  | 'ADMIN_CREDENTIALS_NOT_CONFIGURED'
  | 'ADMIN_AUTH_UNAVAILABLE';

export const ADMIN_SESSION_COOKIE_NAME = 'st_admin_session';
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
export const ADMIN_SESSION_TTL_SEC = Math.floor(ADMIN_SESSION_TTL_MS / 1000);
const MIN_SESSION_SECRET_LENGTH = 32;
const ACTIVITY_TOUCH_INTERVAL_MS = 60 * 1000;
const INVALID_CREDENTIALS_MESSAGE = 'Email atau password tidak sesuai.';

let cachedDevSigningSecret: string | null = null;
let warnedStartupConfig = false;

// Brute-force login rate limiter per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function getUserAgent(req: Request): string {
  const ua = req.headers['user-agent'];
  return typeof ua === 'string' ? ua.slice(0, 500) : '';
}

export function isProductionAuthEnvironment(): boolean {
  if (process.env.NODE_ENV === 'test') return false;
  const nodeEnv = (process.env.NODE_ENV || '').trim().toLowerCase();
  const appEnv = (process.env.APP_ENV || '').trim().toLowerCase();
  const vercelEnv = (process.env.VERCEL_ENV || '').trim().toLowerCase();
  return nodeEnv === 'production' || appEnv === 'production' || vercelEnv === 'production';
}

function isPlaceholderSecret(raw: string): boolean {
  return /^(changeme|your[_-]|example|replace|default|secret|placeholder|<|\[)/i.test(raw);
}

export function validateSessionSecretConfig(): {
  valid: boolean;
  source: 'env' | 'dev-persisted' | 'missing';
  code?: 'SESSION_SECRET_NOT_CONFIGURED';
  error?: string;
} {
  const raw = (process.env.SESSION_SECRET || '').trim();
  if (raw.length > 0) {
    if (raw.length < MIN_SESSION_SECRET_LENGTH || isPlaceholderSecret(raw)) {
      return {
        valid: false,
        source: 'missing',
        code: 'SESSION_SECRET_NOT_CONFIGURED',
        error:
          'Konfigurasi SESSION_SECRET tidak valid: gunakan string acak kriptografis minimal 32 karakter pada Environment Variables server.',
      };
    }
    return { valid: true, source: 'env' };
  }

  if (isProductionAuthEnvironment()) {
    return {
      valid: false,
      source: 'missing',
      code: 'SESSION_SECRET_NOT_CONFIGURED',
      error:
        'Konfigurasi server belum lengkap: environment variable SESSION_SECRET wajib diatur (minimal 32 karakter acak) di Vercel Environment Variables.',
    };
  }

  return { valid: true, source: 'dev-persisted' };
}

export function getEnvAdminConfig(): { email: string; password: string } | null {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (!envPass) return null;
  const envEmail = (process.env.ADMIN_EMAIL || 'admin@smarttech.id').trim().toLowerCase();
  return { email: envEmail, password: envPass };
}

export function getConfiguredAdminEmail(): string {
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (envEmail) return envEmail;
  const stored = adminStore.getAdminCredential();
  if (stored?.email) return stored.email.trim().toLowerCase();
  return 'admin@smarttech.id';
}

export function validateAuthStartupConfig(): void {
  if (warnedStartupConfig) return;
  const secretCheck = validateSessionSecretConfig();
  if (!secretCheck.valid) {
    warnedStartupConfig = true;
    console.error(`[AdminAuth] CRITICAL CONFIGURATION ERROR: ${secretCheck.error}`);
  }
  if (isProductionAuthEnvironment() && !getEnvAdminConfig()) {
    warnedStartupConfig = true;
    console.error(
      '[AdminAuth] CRITICAL CONFIGURATION ERROR: ADMIN_EMAIL dan ADMIN_PASSWORD wajib dikonfigurasi di Vercel Environment Variables.'
    );
  }
  if (isServerlessRuntime() && process.env.NODE_ENV !== 'test' && !pool) {
    warnedStartupConfig = true;
    console.error(
      '[AdminAuth] CRITICAL CONFIGURATION ERROR: DATABASE_URL wajib dikonfigurasi di Vercel Environment Variables untuk penyimpanan sesi admin.'
    );
  }
}

export function checkLoginRateLimit(req: Request): { allowed: boolean; retryAfterSec?: number } {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = process.env.NODE_ENV === 'test' ? 40 : 10;

  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  entry.count += 1;
  return { allowed: true };
}

export function resetLoginRateLimit(req: Request): void {
  const ip = getClientIp(req);
  loginAttempts.delete(ip);
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function safeEqualDigest(a: string, b: string): boolean {
  const digA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digA, digB);
}

export async function ensureAdminAuthReady(options?: { needStore?: boolean }): Promise<void> {
  if (pool) {
    const ok = await ensureAdminSessionsTable();
    if (!ok) {
      throw new Error('Tabel admin_sessions PostgreSQL tidak dapat diakses.');
    }
    if (options?.needStore) {
      await adminStore.waitForReady();
    }
    return;
  }
  await adminStore.waitForReady();
}

function resolveSigningSecretOrThrow(): string {
  const check = validateSessionSecretConfig();
  if (!check.valid) {
    throw new Error(check.error || 'SESSION_SECRET tidak valid.');
  }
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= MIN_SESSION_SECRET_LENGTH) {
    return envSecret;
  }
  if (cachedDevSigningSecret) {
    return cachedDevSigningSecret;
  }
  cachedDevSigningSecret = adminStore.getOrCreateAdminSigningSecret();
  return cachedDevSigningSecret;
}

export async function getAdminAuthStatus(): Promise<{
  configured: boolean;
  sessionSecretConfigured: boolean;
  databaseConfigured: boolean;
  sessionConfigError?: string;
}> {
  if (!pool) {
    await adminStore.waitForReady();
  }
  const secretCheck = validateSessionSecretConfig();
  const envCfg = getEnvAdminConfig();
  const hasStoredFallback = !isProductionAuthEnvironment() && Boolean(adminStore.getAdminCredential());
  const serverlessNeedsDb =
    isServerlessRuntime() && process.env.NODE_ENV !== 'test' && !pool;

  let configError = secretCheck.valid ? undefined : secretCheck.error;
  if (!configError && serverlessNeedsDb) {
    configError =
      'Database PostgreSQL (DATABASE_URL) belum dikonfigurasi di Vercel Environment Variables.';
  }

  return {
    configured: Boolean(envCfg || hasStoredFallback),
    sessionSecretConfigured: secretCheck.valid,
    databaseConfigured: Boolean(pool),
    ...(configError ? { sessionConfigError: configError } : {}),
  };
}

function buildSignedSessionToken(params: {
  email: string;
  name: string;
  nowMs?: number;
}): { rawToken: string; tokenHash: string; payload: AdminUserSession } {
  const signingSecret = resolveSigningSecretOrThrow();
  const now = params.nowMs ?? Date.now();
  const sid = `adm_sess_${crypto.randomBytes(16).toString('hex')}`;
  const nonce = crypto.randomBytes(32).toString('base64url');
  const payload: AdminUserSession = {
    sid,
    email: params.email,
    name: params.name,
    role: 'admin',
    iat: now,
    exp: now + ADMIN_SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const body = `${encodedPayload}.${nonce}`;
  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(body)
    .digest('base64url');
  const rawToken = `${body}.${signature}`;
  const tokenHash = sha256Hex(rawToken);
  return { rawToken, tokenHash, payload };
}

export async function createAdminSession(params: {
  email: string;
  name: string;
  req?: Request;
}): Promise<{
  token: string;
  session: AdminUserSession;
  expiresAt: string;
}> {
  if (isServerlessRuntime() && process.env.NODE_ENV !== 'test' && !pool) {
    throw new Error('DATABASE_URL belum dikonfigurasi untuk menyimpan sesi admin.');
  }

  await ensureAdminAuthReady();
  const now = Date.now();
  const { rawToken, tokenHash, payload } = buildSignedSessionToken({
    email: params.email,
    name: params.name,
    nowMs: now,
  });

  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(payload.exp).toISOString();
  const ipAddress = params.req ? getClientIp(params.req) : undefined;
  const userAgent = params.req ? getUserAgent(params.req) : undefined;

  const sessionRecord: StoredAdminSession = {
    id: payload.sid,
    adminEmail: payload.email,
    adminName: payload.name,
    role: 'admin',
    tokenHash,
    credentialVersion: 1,
    ipAddress,
    userAgent,
    createdAt,
    expiresAt,
    lastActivityAt: createdAt,
    revokedAt: null,
    revokeReason: null,
  };

  if (pool) {
    const tableReady = await ensureAdminSessionsTable();
    if (!tableReady) {
      throw new Error('Tabel admin_sessions PostgreSQL tidak tersedia.');
    }
    await pool.query(
      `INSERT INTO admin_sessions (
        id, admin_email, admin_name, role, token_hash, credential_version,
        ip_address, user_agent, created_at, expires_at, last_activity_at, revoked_at, revoke_reason
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NULL, NULL)`,
      [
        sessionRecord.id,
        sessionRecord.adminEmail,
        sessionRecord.adminName,
        sessionRecord.role,
        sessionRecord.tokenHash,
        sessionRecord.credentialVersion,
        sessionRecord.ipAddress || null,
        sessionRecord.userAgent || null,
        sessionRecord.createdAt,
        sessionRecord.expiresAt,
        sessionRecord.lastActivityAt,
      ]
    );
  } else {
    adminStore.upsertAdminSession(sessionRecord);
  }

  return { token: rawToken, session: payload, expiresAt };
}

/**
 * Synchronous session-issuing helper preserved for existing backend integration tests.
 */
export function issueAdminToken(user: { email: string; name: string }): string {
  const now = Date.now();
  const { rawToken, tokenHash, payload } = buildSignedSessionToken({
    email: user.email,
    name: user.name,
    nowMs: now,
  });
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(payload.exp).toISOString();

  const sessionRecord: StoredAdminSession = {
    id: payload.sid,
    adminEmail: payload.email,
    adminName: payload.name,
    role: 'admin',
    tokenHash,
    credentialVersion: 1,
    createdAt,
    expiresAt,
    lastActivityAt: createdAt,
    revokedAt: null,
    revokeReason: null,
  };

  adminStore.upsertAdminSession(sessionRecord);
  if (pool) {
    ensureAdminSessionsTable()
      .then(() =>
        pool!.query(
          `INSERT INTO admin_sessions (
            id, admin_email, admin_name, role, token_hash, credential_version,
            created_at, expires_at, last_activity_at, revoked_at, revoke_reason
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NULL, NULL)
          ON CONFLICT (token_hash) DO NOTHING`,
          [
            sessionRecord.id,
            sessionRecord.adminEmail,
            sessionRecord.adminName,
            sessionRecord.role,
            sessionRecord.tokenHash,
            sessionRecord.credentialVersion,
            sessionRecord.createdAt,
            sessionRecord.expiresAt,
            sessionRecord.lastActivityAt,
          ]
        )
      )
      .catch(() => undefined);
  }

  return rawToken;
}

export async function verifyAdminLogin(
  email: string,
  password: string,
  req?: Request
): Promise<{
  success: boolean;
  statusCode?: number;
  code?: AdminAuthErrorCode | 'INVALID_CREDENTIALS' | 'VALIDATION_ERROR';
  error?: string;
  token?: string;
  expiresAt?: string;
  user?: { email: string; name: string; role: 'admin' };
}> {
  const secretCheck = validateSessionSecretConfig();
  if (!secretCheck.valid) {
    return {
      success: false,
      statusCode: 503,
      code: secretCheck.code,
      error: secretCheck.error,
    };
  }

  if (isServerlessRuntime() && process.env.NODE_ENV !== 'test' && !pool) {
    return {
      success: false,
      statusCode: 503,
      code: 'ADMIN_AUTH_UNAVAILABLE',
      error:
        'Konfigurasi database belum lengkap: DATABASE_URL wajib diatur di Vercel Environment Variables untuk menyimpan sesi admin.',
    };
  }

  try {
    await ensureAdminAuthReady({ needStore: !pool });
  } catch (err: any) {
    console.error('[AdminAuth] Database unavailable during login prep:', err?.message || 'unknown');
    return {
      success: false,
      statusCode: 503,
      code: 'ADMIN_AUTH_UNAVAILABLE',
      error: 'Database sementara tidak tersedia. Silakan coba beberapa saat lagi.',
    };
  }

  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';
  if (!cleanEmail || !rawPassword) {
    return {
      success: false,
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      error: 'Email dan password wajib diisi.',
    };
  }

  // 1. Single source of truth in Vercel / Production: ADMIN_EMAIL + ADMIN_PASSWORD
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    const emailMatches = safeEqualDigest(cleanEmail, envCfg.email);
    const passMatches = safeEqualDigest(rawPassword, envCfg.password);
    if (!emailMatches || !passMatches) {
      return {
        success: false,
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        error: INVALID_CREDENTIALS_MESSAGE,
      };
    }

    try {
      const created = await createAdminSession({
        email: envCfg.email,
        name: 'Administrator Smart Tech',
        req,
      });
      adminStore.logActivity(envCfg.email, 'Auth', 'Login Admin', 'Masuk ke CRM Dashboard Smart Tech', {
        skipNormalizedSync: true,
      });
      return {
        success: true,
        token: created.token,
        expiresAt: created.expiresAt,
        user: { email: envCfg.email, name: 'Administrator Smart Tech', role: 'admin' },
      };
    } catch (err: any) {
      console.error('[AdminAuth] Failed creating admin session:', err?.message || 'unknown error');
      return {
        success: false,
        statusCode: 503,
        code: 'ADMIN_AUTH_UNAVAILABLE',
        error: 'Layanan penyimpanan sesi sementara tidak tersedia. Silakan coba lagi.',
      };
    }
  }

  // In production, ADMIN_PASSWORD must be explicitly set in Vercel Environment Variables
  if (isProductionAuthEnvironment()) {
    return {
      success: false,
      statusCode: 503,
      code: 'ADMIN_CREDENTIALS_NOT_CONFIGURED',
      error:
        'Konfigurasi server belum lengkap: ADMIN_EMAIL dan ADMIN_PASSWORD wajib diatur di Vercel Environment Variables.',
    };
  }

  // 2. Local preview / development fallback (scrypt hash only, never plaintext)
  await adminStore.waitForReady();
  const storedCred = adminStore.getAdminCredential();
  if (!storedCred) {
    return {
      success: false,
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      error: INVALID_CREDENTIALS_MESSAGE,
    };
  }

  const emailMatches = safeEqualDigest(cleanEmail, storedCred.email.trim().toLowerCase());
  const { hash } = hashPassword(rawPassword, storedCred.salt);
  const hashMatches = safeEqualString(hash, storedCred.hash);

  if (!emailMatches || !hashMatches) {
    return {
      success: false,
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      error: INVALID_CREDENTIALS_MESSAGE,
    };
  }

  try {
    const created = await createAdminSession({
      email: storedCred.email,
      name: storedCred.name || 'Administrator Smart Tech',
      req,
    });
    adminStore.logActivity(
      storedCred.email,
      'Auth',
      'Login Admin',
      'Masuk ke CRM Dashboard Smart Tech',
      { skipNormalizedSync: true }
    );
    return {
      success: true,
      token: created.token,
      expiresAt: created.expiresAt,
      user: {
        email: storedCred.email,
        name: storedCred.name || 'Administrator Smart Tech',
        role: 'admin',
      },
    };
  } catch (err: any) {
    console.error('[AdminAuth] Failed creating admin session:', err?.message || 'unknown error');
    return {
      success: false,
      statusCode: 503,
      code: 'ADMIN_AUTH_UNAVAILABLE',
      error: 'Layanan penyimpanan sesi sementara tidak tersedia. Silakan coba lagi.',
    };
  }
}

export async function revokeAdminSessionByToken(
  token: string,
  reason = 'logout',
  options?: { strict?: boolean }
): Promise<void> {
  if (!token || typeof token !== 'string') return;
  const tokenHash = sha256Hex(token.trim());
  adminStore.revokeAdminSessionByTokenHash(tokenHash, reason);
  if (pool) {
    try {
      const ok = await ensureAdminSessionsTable();
      if (!ok) {
        throw new Error('Tabel admin_sessions tidak tersedia.');
      }
      await pool.query(
        'UPDATE admin_sessions SET revoked_at = NOW(), revoke_reason = $1 WHERE token_hash = $2 AND revoked_at IS NULL',
        [reason, tokenHash]
      );
    } catch (err: any) {
      console.error('[AdminAuth] Failed revoking session in PostgreSQL:', err.message);
      if (options?.strict) {
        throw err;
      }
    }
  }
}

function parseSignedTokenParts(token: string): { payload: AdminUserSession } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [encodedPayload, nonce, sig] = parts;
  if (!encodedPayload || !nonce || !sig) return null;

  let signingSecret: string;
  try {
    signingSecret = resolveSigningSecretOrThrow();
  } catch {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(`${encodedPayload}.${nonce}`)
    .digest('base64url');

  if (!safeEqualString(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AdminUserSession;
    if (!payload || payload.role !== 'admin' || !payload.exp || !payload.sid || !payload.email) {
      return null;
    }
    return { payload };
  } catch {
    return null;
  }
}

function getRevokedMessage(reason?: string | null): string {
  if (reason === 'lockout') {
    return 'Dashboard Admin telah dikunci (Lockout). Silakan login kembali untuk membuka akses.';
  }
  return 'Sesi admin telah diakhiri. Silakan login kembali.';
}

export async function verifyAdminSessionToken(token: string): Promise<{
  valid: boolean;
  statusCode?: number;
  code?: AdminAuthErrorCode;
  error?: string;
  revokeReason?: string | null;
  session?: AdminUserSession;
  expiresAt?: string;
  lastActivityAt?: string;
}> {
  const secretCheck = validateSessionSecretConfig();
  if (!secretCheck.valid) {
    return {
      valid: false,
      statusCode: 503,
      code: 'SESSION_SECRET_NOT_CONFIGURED',
      error: secretCheck.error,
    };
  }

  try {
    await ensureAdminAuthReady({ needStore: !pool });
  } catch (err: any) {
    console.error('[AdminAuth] Session store check unavailable:', err?.message || 'unknown');
    return {
      valid: false,
      statusCode: 503,
      code: 'ADMIN_AUTH_UNAVAILABLE',
      error: 'Layanan verifikasi sesi sementara tidak tersedia. Silakan coba beberapa saat lagi.',
    };
  }

  const parsed = parseSignedTokenParts(token);
  if (!parsed) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_INVALID',
      error: 'Sesi admin tidak valid atau telah berakhir. Silakan login kembali.',
    };
  }

  const { payload } = parsed;
  const now = Date.now();
  if (now >= payload.exp) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_EXPIRED',
      error: 'Sesi admin telah kedaluwarsa. Silakan login kembali.',
    };
  }

  const tokenHash = sha256Hex(token.trim());

  if (pool) {
    try {
      const tableOk = await ensureAdminSessionsTable();
      if (!tableOk) {
        throw new Error('admin_sessions table unavailable');
      }
      const res = await pool.query(
        `SELECT id, admin_email, admin_name, role, expires_at, last_activity_at, revoked_at, revoke_reason
         FROM admin_sessions
         WHERE token_hash = $1
         LIMIT 1`,
        [tokenHash]
      );

      if (res.rows.length === 0) {
        return {
          valid: false,
          statusCode: 401,
          code: 'ADMIN_SESSION_INVALID',
          error: 'Sesi admin tidak ditemukan. Silakan login kembali.',
        };
      }

      const row = res.rows[0];
      if (row.role !== 'admin') {
        return {
          valid: false,
          statusCode: 401,
          code: 'ADMIN_SESSION_INVALID',
          error: 'Sesi tidak memiliki hak akses administrator.',
        };
      }

      if (row.revoked_at) {
        return {
          valid: false,
          statusCode: 401,
          code: 'ADMIN_SESSION_REVOKED',
          revokeReason: row.revoke_reason || null,
          error: getRevokedMessage(row.revoke_reason),
        };
      }

      const dbExpiresMs = new Date(row.expires_at).getTime();
      if (!Number.isFinite(dbExpiresMs) || now >= dbExpiresMs) {
        return {
          valid: false,
          statusCode: 401,
          code: 'ADMIN_SESSION_EXPIRED',
          error: 'Sesi admin telah berakhir. Silakan login kembali.',
        };
      }

      const lastActivityMs = row.last_activity_at ? new Date(row.last_activity_at).getTime() : 0;
      let lastActivityIso = row.last_activity_at
        ? new Date(row.last_activity_at).toISOString()
        : new Date(now).toISOString();

      if (now - lastActivityMs > ACTIVITY_TOUCH_INTERVAL_MS) {
        lastActivityIso = new Date(now).toISOString();
        pool
          .query('UPDATE admin_sessions SET last_activity_at = $1 WHERE id = $2', [
            lastActivityIso,
            row.id,
          ])
          .catch(() => undefined);
      }

      return {
        valid: true,
        session: {
          sid: row.id,
          email: row.admin_email,
          name: row.admin_name,
          role: 'admin',
          iat: payload.iat,
          exp: dbExpiresMs,
        },
        expiresAt: new Date(dbExpiresMs).toISOString(),
        lastActivityAt: lastActivityIso,
      };
    } catch (err: any) {
      console.error('[AdminAuth] PostgreSQL session verification unavailable:', err.message);
      return {
        valid: false,
        statusCode: 503,
        code: 'ADMIN_AUTH_UNAVAILABLE',
        error: 'Layanan verifikasi sesi sementara tidak tersedia. Silakan coba beberapa saat lagi.',
      };
    }
  }

  // Fallback for local non-serverless dev/test without PostgreSQL
  const stored = adminStore.findAdminSessionByTokenHash(tokenHash);
  if (!stored) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_INVALID',
      error: 'Sesi admin tidak ditemukan. Silakan login kembali.',
    };
  }
  if (stored.role !== 'admin') {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_INVALID',
      error: 'Sesi tidak memiliki hak akses administrator.',
    };
  }
  if (stored.revokedAt) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_REVOKED',
      revokeReason: stored.revokeReason || null,
      error: getRevokedMessage(stored.revokeReason),
    };
  }
  const expMs = Date.parse(stored.expiresAt);
  if (!Number.isFinite(expMs) || now >= expMs) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_EXPIRED',
      error: 'Sesi admin telah kedaluwarsa. Silakan login kembali.',
    };
  }

  const lastActivityMs = Date.parse(stored.lastActivityAt);
  let lastActivityIso = stored.lastActivityAt;
  if (!Number.isFinite(lastActivityMs) || now - lastActivityMs > ACTIVITY_TOUCH_INTERVAL_MS) {
    lastActivityIso = new Date(now).toISOString();
    adminStore.touchAdminSession(stored.id, lastActivityIso);
  }

  return {
    valid: true,
    session: {
      sid: stored.id,
      email: stored.adminEmail,
      name: stored.adminName,
      role: 'admin',
      iat: payload.iat,
      exp: expMs,
    },
    expiresAt: stored.expiresAt,
    lastActivityAt: lastActivityIso,
  };
}

function extractCookieValuesByName(req: Request, cookieName: string): string[] {
  const header = req.headers.cookie;
  if (!header || typeof header !== 'string') return [];
  const values: string[] = [];
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key !== cookieName) continue;
    const rawVal = part.slice(idx + 1).trim();
    if (!rawVal) continue;
    let decoded = rawVal;
    try {
      decoded = decodeURIComponent(rawVal);
    } catch {
      decoded = rawVal;
    }
    const clean = decoded.trim();
    if (clean && !values.includes(clean)) {
      values.push(clean);
    }
  }
  return values;
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const val = authHeader.slice(7).trim();
    return val.length > 0 ? val : null;
  }
  return null;
}

export function extractAllAdminSessionTokens(
  req: Request
): Array<{ token: string; source: 'cookie' | 'bearer' }> {
  const candidates: Array<{ token: string; source: 'cookie' | 'bearer' }> = [];
  const cookieTokens = extractCookieValuesByName(req, ADMIN_SESSION_COOKIE_NAME);
  for (const token of cookieTokens) {
    candidates.push({ token, source: 'cookie' });
  }
  const bearer = extractBearerToken(req);
  if (bearer && !candidates.some((c) => c.token === bearer)) {
    candidates.push({ token: bearer, source: 'bearer' });
  }
  return candidates;
}

export function extractAdminSessionToken(req: Request): {
  token: string | null;
  source: 'cookie' | 'bearer' | null;
} {
  const all = extractAllAdminSessionTokens(req);
  if (all.length > 0) {
    return all[0];
  }
  return { token: null, source: null };
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const xfSsl = String(req.headers['x-forwarded-ssl'] || '').toLowerCase();
  const reqProto = String(req.protocol || '').toLowerCase();
  return (
    xfProto.includes('https') ||
    xfSsl === 'on' ||
    reqProto === 'https' ||
    Boolean(req.secure)
  );
}

export function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const expiresHttpDate = new Date(Date.now() + ADMIN_SESSION_TTL_MS).toUTCString();
  const baseAttrs = `Path=/; Max-Age=${ADMIN_SESSION_TTL_SEC}; Expires=${expiresHttpDate}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append(
      'Set-Cookie',
      `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; SameSite=Lax`
    );
  }
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const expiredDate = 'Thu, 01 Jan 1970 00:00:00 GMT';
  const baseAttrs = `Path=/; Max-Age=0; Expires=${expiredDate}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${ADMIN_SESSION_COOKIE_NAME}=; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append('Set-Cookie', `${ADMIN_SESSION_COOKIE_NAME}=; ${baseAttrs}; SameSite=Lax`);
  }
}

export function verifyAdminCsrf(req: Request): boolean {
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.trim()) {
    if (!expectedHost) return false;
    try {
      const parsedOrigin = new URL(origin);
      return parsedOrigin.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = req.headers.referer;
  if (typeof referer === 'string' && referer.trim()) {
    if (!expectedHost) return false;
    try {
      const parsedReferer = new URL(referer);
      return parsedReferer.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  return true;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function requireAdminAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const candidates = extractAllAdminSessionTokens(req);
    if (candidates.length === 0) {
      const secretCheck = validateSessionSecretConfig();
      if (!secretCheck.valid) {
        res.status(503).json({
          success: false,
          code: secretCheck.code,
          error: secretCheck.error,
        });
        return;
      }
      res.status(401).json({
        success: false,
        code: 'ADMIN_AUTH_REQUIRED',
        error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.',
      });
      return;
    }

    if (candidates.some((c) => c.source === 'cookie') && MUTATING_METHODS.has(req.method.toUpperCase())) {
      if (!verifyAdminCsrf(req)) {
        res.status(403).json({
          success: false,
          code: 'ADMIN_CSRF_INVALID',
          error: 'Permintaan ditolak oleh validasi keamanan origin/CSRF.',
        });
        return;
      }
    }

    let fallbackFailure: Awaited<ReturnType<typeof verifyAdminSessionToken>> | null = null;
    for (const candidate of candidates) {
      const result = await verifyAdminSessionToken(candidate.token);
      if (result.valid && result.session) {
        (req as any).adminUser = result.session;
        (req as any).adminSessionToken = candidate.token;
        (req as any).adminSessionMeta = {
          expiresAt: result.expiresAt,
          lastActivityAt: result.lastActivityAt,
        };
        next();
        return;
      }
      if (!fallbackFailure || result.statusCode === 503 || result.code === 'ADMIN_SESSION_REVOKED') {
        fallbackFailure = result;
      }
      if (result.statusCode === 503) {
        break;
      }
    }

    res.status(fallbackFailure?.statusCode || 401).json({
      success: false,
      code: fallbackFailure?.code || 'ADMIN_SESSION_INVALID',
      error:
        fallbackFailure?.error ||
        'Sesi admin tidak valid atau telah berakhir. Silakan login kembali.',
    });
  } catch (err) {
    next(err);
  }
}
