import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { pool, ensureAdminSessionsTable, isServerlessRuntime } from './db.ts';
import { adminStore, type StoredAdminSession } from './adminStore.ts';
import type { PermissionKey, StaffRole } from '../types.ts';
import {
  ALL_PERMISSIONS,
  normalizeStaffRole,
} from './commandPermissions.ts';

export interface AdminUserSession {
  sid: string;
  userId?: string;
  email: string;
  name: string;
  role: StaffRole;
  permissions: PermissionKey[];
  iat: number;
  exp: number;
}

export interface ImpersonationTokenPayload {
  impId: string;
  superAdminEmail: string;
  superAdminName: string;
  clientId: string;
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
  | 'ADMIN_AUTH_UNAVAILABLE'
  | 'STAFF_ACCOUNT_INACTIVE'
  | 'FORBIDDEN_INSUFFICIENT_ROLE';

export const IMPERSONATION_COOKIE_NAME = 'st_impersonation_session';
export const IMPERSONATION_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const IMPERSONATION_TTL_SEC = Math.floor(IMPERSONATION_TTL_MS / 1000);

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
  userId?: string;
  email: string;
  name: string;
  role?: StaffRole;
  permissions?: PermissionKey[];
  nowMs?: number;
}): { rawToken: string; tokenHash: string; payload: AdminUserSession } {
  const signingSecret = resolveSigningSecretOrThrow();
  const now = params.nowMs ?? Date.now();
  const sid = `adm_sess_${crypto.randomBytes(16).toString('hex')}`;
  const nonce = crypto.randomBytes(32).toString('base64url');
  const resolvedRole: StaffRole = params.role || 'SUPER_ADMIN';
  const resolvedPermissions =
    params.permissions && params.permissions.length > 0
      ? params.permissions
      : adminStore.getPermissionsForRole(resolvedRole);
  const payload: AdminUserSession = {
    sid,
    ...(params.userId ? { userId: params.userId } : {}),
    email: params.email,
    name: params.name,
    role: resolvedRole,
    permissions: resolvedPermissions,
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
  userId?: string;
  email: string;
  name: string;
  role?: StaffRole;
  permissions?: PermissionKey[];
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
    userId: params.userId,
    email: params.email,
    name: params.name,
    role: params.role || 'SUPER_ADMIN',
    permissions: params.permissions,
    nowMs: now,
  });

  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(payload.exp).toISOString();
  const ipAddress = params.req ? getClientIp(params.req) : undefined;
  const userAgent = params.req ? getUserAgent(params.req) : undefined;

  const sessionRecord: StoredAdminSession = {
    id: payload.sid,
    userId: payload.userId,
    adminEmail: payload.email,
    adminName: payload.name,
    role: payload.role,
    permissions: payload.permissions,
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
        id, user_id, admin_email, admin_name, role, permissions, token_hash, credential_version,
        ip_address, user_agent, created_at, expires_at, last_activity_at, revoked_at, revoke_reason
      ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12, $13, NULL, NULL)`,
      [
        sessionRecord.id,
        sessionRecord.userId || null,
        sessionRecord.adminEmail,
        sessionRecord.adminName,
        sessionRecord.role,
        JSON.stringify(sessionRecord.permissions || []),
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
 * Synchronous session-issuing helper preserved for existing backend integration tests & RBAC tests.
 */
export function issueAdminToken(user: {
  email: string;
  name: string;
  role?: StaffRole;
  userId?: string;
  permissions?: PermissionKey[];
}): string {
  const now = Date.now();
  const role: StaffRole = user.role || 'SUPER_ADMIN';
  const permissions =
    user.permissions && user.permissions.length > 0
      ? user.permissions
      : adminStore.getPermissionsForRole(role);
  const { rawToken, tokenHash, payload } = buildSignedSessionToken({
    userId: user.userId,
    email: user.email,
    name: user.name,
    role,
    permissions,
    nowMs: now,
  });
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(payload.exp).toISOString();

  const sessionRecord: StoredAdminSession = {
    id: payload.sid,
    userId: payload.userId,
    adminEmail: payload.email,
    adminName: payload.name,
    role: payload.role,
    permissions: payload.permissions,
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
            id, user_id, admin_email, admin_name, role, permissions, token_hash, credential_version,
            created_at, expires_at, last_activity_at, revoked_at, revoke_reason
          ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, NULL, NULL)
          ON CONFLICT (token_hash) DO NOTHING`,
          [
            sessionRecord.id,
            sessionRecord.userId || null,
            sessionRecord.adminEmail,
            sessionRecord.adminName,
            sessionRecord.role,
            JSON.stringify(sessionRecord.permissions || []),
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
  user?: { userId?: string; email: string; name: string; role: StaffRole; permissions: PermissionKey[] };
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

  // 1. Primary Owner / Super Admin from Environment Variables (or local stored credential)
  const envCfg = getEnvAdminConfig();
  if (envCfg && safeEqualDigest(cleanEmail, envCfg.email)) {
    const passMatches = safeEqualDigest(rawPassword, envCfg.password);
    if (!passMatches) {
      return {
        success: false,
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        error: INVALID_CREDENTIALS_MESSAGE,
      };
    }

    try {
      const permissions = [...ALL_PERMISSIONS];
      const created = await createAdminSession({
        email: envCfg.email,
        name: 'Owner / Super Admin',
        role: 'SUPER_ADMIN',
        permissions,
        req,
      });
      adminStore.logActivity(
        envCfg.email,
        'Auth',
        'Login Super Admin',
        'Masuk ke SmartTech Central Command Center',
        { skipNormalizedSync: true }
      );
      return {
        success: true,
        token: created.token,
        expiresAt: created.expiresAt,
        user: {
          email: envCfg.email,
          name: 'Owner / Super Admin',
          role: 'SUPER_ADMIN',
          permissions,
        },
      };
    } catch (err: any) {
      console.error('[AdminAuth] Failed creating Super Admin session:', err?.message || 'unknown error');
      return {
        success: false,
        statusCode: 503,
        code: 'ADMIN_AUTH_UNAVAILABLE',
        error: 'Layanan penyimpanan sesi sementara tidak tersedia. Silakan coba lagi.',
      };
    }
  }

  // 2. Staff Users in Central Command RBAC directory (active across both PostgreSQL & local dev)
  await adminStore.syncFromPostgresIfStale();
  const staffMatch = adminStore.findStaffUserByEmail(cleanEmail);
  if (staffMatch) {
    const { hash } = hashPassword(rawPassword, staffMatch.passwordSalt);
    if (!safeEqualString(hash, staffMatch.passwordHash)) {
      return {
        success: false,
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        error: INVALID_CREDENTIALS_MESSAGE,
      };
    }
    if (staffMatch.status !== 'active') {
      return {
        success: false,
        statusCode: 403,
        code: 'STAFF_ACCOUNT_INACTIVE',
        error: 'Akun internal ini sedang dinonaktifkan oleh Super Admin.',
      };
    }

    const permissions = adminStore.getPermissionsForRole(staffMatch.role);
    try {
      const created = await createAdminSession({
        userId: staffMatch.id,
        email: staffMatch.email,
        name: staffMatch.name,
        role: staffMatch.role,
        permissions,
        req,
      });
      adminStore.markStaffUserLastLogin(staffMatch.id);
      adminStore.logActivity(
        staffMatch.email,
        'Auth',
        `Login ${staffMatch.role}`,
        `${staffMatch.name} masuk ke sistem sebagai ${staffMatch.role}`,
        { skipNormalizedSync: true }
      );
      return {
        success: true,
        token: created.token,
        expiresAt: created.expiresAt,
        user: {
          userId: staffMatch.id,
          email: staffMatch.email,
          name: staffMatch.name,
          role: staffMatch.role,
          permissions,
        },
      };
    } catch (err: any) {
      console.error('[AdminAuth] Failed creating staff session:', err?.message || 'unknown error');
      return {
        success: false,
        statusCode: 503,
        code: 'ADMIN_AUTH_UNAVAILABLE',
        error: 'Layanan penyimpanan sesi sementara tidak tersedia. Silakan coba lagi.',
      };
    }
  }

  // In production, if envCfg was configured and email didn't match envCfg or staff user, fail cleanly
  if (envCfg) {
    return {
      success: false,
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      error: INVALID_CREDENTIALS_MESSAGE,
    };
  }

  // In production without ADMIN_PASSWORD env, report configuration error
  if (isProductionAuthEnvironment()) {
    return {
      success: false,
      statusCode: 503,
      code: 'ADMIN_CREDENTIALS_NOT_CONFIGURED',
      error:
        'Konfigurasi server belum lengkap: ADMIN_EMAIL dan ADMIN_PASSWORD wajib diatur di Vercel Environment Variables.',
    };
  }

  // 3. Local preview / development Owner fallback (scrypt hash only, never plaintext)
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
    const permissions = [...ALL_PERMISSIONS];
    const created = await createAdminSession({
      email: storedCred.email,
      name: storedCred.name || 'Owner / Super Admin',
      role: 'SUPER_ADMIN',
      permissions,
      req,
    });
    adminStore.logActivity(
      storedCred.email,
      'Auth',
      'Login Super Admin',
      'Masuk ke SmartTech Central Command Center',
      { skipNormalizedSync: true }
    );
    return {
      success: true,
      token: created.token,
      expiresAt: created.expiresAt,
      user: {
        email: storedCred.email,
        name: storedCred.name || 'Owner / Super Admin',
        role: 'SUPER_ADMIN',
        permissions,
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
    ) as AdminUserSession & { role: string };
    const normalizedRole = normalizeStaffRole(payload?.role);
    if (!payload || !normalizedRole || !payload.exp || !payload.sid || !payload.email) {
      return null;
    }
    return {
      payload: {
        ...payload,
        role: normalizedRole,
        permissions:
          Array.isArray(payload.permissions) && payload.permissions.length > 0
            ? payload.permissions
            : adminStore.getPermissionsForRole(normalizedRole),
      },
    };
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

export async function verifyAdminSessionToken(
  token: string,
  options?: { skipActivityTouch?: boolean }
): Promise<{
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
        `SELECT id, user_id, admin_email, admin_name, role, permissions, expires_at, last_activity_at, revoked_at, revoke_reason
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
      const normalizedRole = normalizeStaffRole(row.role);
      if (!normalizedRole) {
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

      if (row.user_id) {
        const staffRecord = adminStore.getStaffUserById(row.user_id);
        if (staffRecord && staffRecord.status !== 'active') {
          return {
            valid: false,
            statusCode: 403,
            code: 'STAFF_ACCOUNT_INACTIVE',
            error: 'Akun staff ini telah dinonaktifkan oleh Super Admin.',
          };
        }
      }

      const effectiveRole = row.user_id
        ? adminStore.getStaffUserById(row.user_id)?.role || normalizedRole
        : normalizedRole;
      const effectivePermissions = adminStore.getPermissionsForRole(effectiveRole);

      const lastActivityMs = row.last_activity_at ? new Date(row.last_activity_at).getTime() : 0;
      let lastActivityIso = row.last_activity_at
        ? new Date(row.last_activity_at).toISOString()
        : new Date(now).toISOString();

      if (!options?.skipActivityTouch && now - lastActivityMs > ACTIVITY_TOUCH_INTERVAL_MS) {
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
          userId: row.user_id || undefined,
          email: row.admin_email,
          name: row.admin_name,
          role: effectiveRole,
          permissions: effectivePermissions,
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
  const normalizedRole = normalizeStaffRole(stored.role);
  if (!normalizedRole) {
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

  if (stored.userId) {
    const staffRecord = adminStore.getStaffUserById(stored.userId);
    if (staffRecord && staffRecord.status !== 'active') {
      return {
        valid: false,
        statusCode: 403,
        code: 'STAFF_ACCOUNT_INACTIVE',
        error: 'Akun staff ini telah dinonaktifkan oleh Super Admin.',
      };
    }
  }

  const effectiveRole = stored.userId
    ? adminStore.getStaffUserById(stored.userId)?.role || normalizedRole
    : normalizedRole;
  const effectivePermissions = adminStore.getPermissionsForRole(effectiveRole);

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
      userId: stored.userId,
      email: stored.adminEmail,
      name: stored.adminName,
      role: effectiveRole,
      permissions: effectivePermissions,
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

const SAFE_HOST_PATTERN = /^(?:\[[0-9a-f:]+\]|[a-z0-9-]+(?:\.[a-z0-9-]+)*)(?::\d{1,5})?$/i;

function normalizeAllowedHost(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null' || trimmed.includes('*')) return null;
  if (/[\s@\\]/.test(trimmed)) return null;
  try {
    const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
    const parsed = new URL(hasScheme ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.host.toLowerCase();
    if (!SAFE_HOST_PATTERN.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

function isTrustedProxyEnabled(): boolean {
  if (process.env.VERCEL === '1') return true;
  const trustEnv = String(process.env.TRUST_PROXY || '').trim().toLowerCase();
  return trustEnv === '1' || trustEnv === 'true';
}

function getConfiguredAllowedHosts(): Set<string> {
  const hosts = new Set<string>();
  const addCandidate = (value: string | undefined) => {
    const normalized = normalizeAllowedHost(value);
    if (normalized) hosts.add(normalized);
  };

  const csvOrigins = (process.env.ALLOWED_ORIGINS || '').split(',');
  for (const item of csvOrigins) {
    addCandidate(item);
  }
  addCandidate(process.env.PUBLIC_SITE_URL);
  addCandidate(process.env.APP_URL);
  addCandidate(process.env.VITE_APP_URL);
  addCandidate(process.env.VERCEL_URL);
  addCandidate(process.env.VERCEL_BRANCH_URL);
  addCandidate(process.env.VERCEL_PROJECT_PRODUCTION_URL);

  return hosts;
}

function resolveAllowedCsrfHosts(req: Request): Set<string> {
  const allowed = getConfiguredAllowedHosts();
  const isProd = isProductionAuthEnvironment();
  const trustedProxy = isTrustedProxyEnabled();

  if (trustedProxy) {
    const rawXfh = req.headers['x-forwarded-host'];
    if (typeof rawXfh === 'string' && rawXfh.trim()) {
      const firstXfh = rawXfh.split(',')[0].trim();
      const xfhHost = normalizeAllowedHost(firstXfh);
      // Never blindly trust X-Forwarded-Host in production when explicit domains are configured.
      if (xfhHost && (!isProd || (process.env.VERCEL === '1' && allowed.size === 0))) {
        allowed.add(xfhHost);
      }
    }
  }

  // Only fall back to the raw Host header outside production (e.g., localhost/127.0.0.1 dev & tests).
  // In production, Origin/Referer must match the explicit domain allowlist (or trusted Vercel edge when unset).
  if (!isProd) {
    const rawHost = typeof req.headers.host === 'string' ? req.headers.host : '';
    const reqHost = normalizeAllowedHost(rawHost);
    if (reqHost) {
      allowed.add(reqHost);
    }
  }

  return allowed;
}

function isCookieAuthenticatedCsrfRequest(req: Request): boolean {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader || typeof cookieHeader !== 'string') return false;
  return (
    /(?:^|;\s*)(?:st_admin_session|st_portal_session|st_impersonation_session|st_demo_access)=[^;\s]+/i.test(
      cookieHeader
    )
  );
}

function hasNonCookieBearerAuth(req: Request): boolean {
  const auth = req.headers.authorization;
  return typeof auth === 'string' && /^Bearer\s+\S+/i.test(auth.trim());
}

function isAllowedOriginUrl(rawUrl: string, allowedHosts: Set<string>, isProd: boolean): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null') return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.host.toLowerCase();
    if (!SAFE_HOST_PATTERN.test(host)) return false;
    if (isProd && parsed.protocol !== 'https:') return false;
    return allowedHosts.has(host);
  } catch {
    return false;
  }
}

export interface CsrfCheckOptions {
  /** Force Origin or Referer validation even when no auth cookie is attached. */
  requireOriginOrReferer?: boolean;
}

export function verifyAdminCsrf(req: Request, options?: CsrfCheckOptions): boolean {
  // 1. Always reject browser cross-site fetch metadata immediately.
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const isProd = isProductionAuthEnvironment();
  const allowedHosts = resolveAllowedCsrfHosts(req);

  // 2. Validate Origin strictly against the allowed host set when present.
  //    Never fall back to Referer or X-Requested-With if Origin is invalid or "null".
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.trim()) {
    if (allowedHosts.size === 0) return false;
    return isAllowedOriginUrl(origin, allowedHosts, isProd);
  }

  // 3. Validate Referer strictly against the allowed host set when Origin is absent.
  //    Never fall back to X-Requested-With if Referer is invalid.
  const referer = req.headers.referer;
  if (typeof referer === 'string' && referer.trim()) {
    if (allowedHosts.size === 0) return false;
    return isAllowedOriginUrl(referer, allowedHosts, isProd);
  }

  // 4. Both Origin and Referer are missing:
  //    - Cookie-authenticated mutations (or explicit requireOriginOrReferer) MUST fail closed.
  //    - Custom headers like X-Requested-With NEVER bypass missing Origin/Referer.
  if (options?.requireOriginOrReferer || isCookieAuthenticatedCsrfRequest(req)) {
    return false;
  }

  // Non-cookie Bearer token API requests (with no session cookie attached) remain allowed.
  if (hasNonCookieBearerAuth(req)) {
    return true;
  }

  // Non-cookie credential requests without Origin/Referer/cookies (e.g. server-to-server login):
  // block in production only when a browser Sec-Fetch-Site header is present without Origin/Referer.
  if (isProd && secFetchSite && secFetchSite !== 'none') {
    return false;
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

    const logStage = (req as any).ownerDemoLogStage as
      | ((stage: string, meta?: Record<string, unknown>) => void)
      | undefined;
    const isGenerateRoute = String(req.originalUrl || req.path || '').includes('/owner-demo-codes/generate');

    let fallbackFailure: Awaited<ReturnType<typeof verifyAdminSessionToken>> | null = null;
    for (const candidate of candidates) {
      const result = await verifyAdminSessionToken(candidate.token, {
        skipActivityTouch: isGenerateRoute,
      });
      if (result.valid && result.session) {
        (req as any).adminUser = result.session;
        (req as any).adminSessionToken = candidate.token;
        (req as any).adminSessionMeta = {
          expiresAt: result.expiresAt,
          lastActivityAt: result.lastActivityAt,
        };
        logStage?.('AUTHENTICATION_CHECK', { ok: true });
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

    logStage?.('AUTHENTICATION_CHECK', {
      ok: false,
      code: fallbackFailure?.code || 'ADMIN_SESSION_INVALID',
      statusCode: fallbackFailure?.statusCode || 401,
    });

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

export function requirePermission(permission: PermissionKey) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const adminUser = (req as any).adminUser as AdminUserSession | undefined;
    if (!adminUser) {
      res.status(401).json({
        success: false,
        code: 'ADMIN_AUTH_REQUIRED',
        error: 'Autentikasi diperlukan.',
      });
      return;
    }
    if (adminUser.role === 'SUPER_ADMIN') {
      next();
      return;
    }
    const perms = Array.isArray(adminUser.permissions) ? adminUser.permissions : [];
    if (!perms.includes(permission)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_INSUFFICIENT_ROLE',
        requiredPermission: permission,
        userRole: adminUser.role,
        error: `Akses ditolak: role ${adminUser.role} tidak memiliki izin (${permission}).`,
      });
      return;
    }
    next();
  };
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  const adminUser = (req as any).adminUser as AdminUserSession | undefined;
  if (!adminUser) {
    res.status(401).json({
      success: false,
      code: 'ADMIN_AUTH_REQUIRED',
      error: 'Autentikasi diperlukan.',
    });
    return;
  }
  if (adminUser.role !== 'SUPER_ADMIN') {
    res.status(403).json({
      success: false,
      code: 'FORBIDDEN_INSUFFICIENT_ROLE',
      userRole: adminUser.role,
      error: 'Akses ditolak: fitur ini khusus untuk Owner / SUPER_ADMIN.',
    });
    return;
  }
  next();
}

export async function resolveOptionalAdminSession(
  req: Request
): Promise<AdminUserSession | null> {
  try {
    const candidates = extractAllAdminSessionTokens(req);
    if (candidates.length === 0) return null;
    for (const candidate of candidates) {
      const result = await verifyAdminSessionToken(candidate.token);
      if (result.valid && result.session) {
        return result.session;
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ============================================================================
// SUPER ADMIN VIEW-AS-CLIENT IMPERSONATION ENGINE
// ============================================================================

export function issueImpersonationToken(params: {
  impId: string;
  superAdminEmail: string;
  superAdminName: string;
  clientId: string;
  nowMs?: number;
}): { token: string; tokenHash: string; expiresAt: string } {
  const signingSecret = resolveSigningSecretOrThrow();
  const now = params.nowMs ?? Date.now();
  const exp = now + IMPERSONATION_TTL_MS;
  const payload: ImpersonationTokenPayload = {
    impId: params.impId,
    superAdminEmail: params.superAdminEmail,
    superAdminName: params.superAdminName,
    clientId: params.clientId,
    iat: now,
    exp,
  };
  const nonce = crypto.randomBytes(24).toString('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const body = `${encodedPayload}.${nonce}`;
  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(body)
    .digest('base64url');
  const token = `${body}.${signature}`;
  return {
    token,
    tokenHash: sha256Hex(token),
    expiresAt: new Date(exp).toISOString(),
  };
}

export function extractImpersonationToken(req: Request): string | null {
  const headerToken = req.headers['x-impersonation-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookieTokens = extractCookieValuesByName(req, IMPERSONATION_COOKIE_NAME);
  if (cookieTokens.length > 0) {
    return cookieTokens[0];
  }
  return null;
}

export function setImpersonationCookie(req: Request, res: Response, token: string): void {
  const expiresHttpDate = new Date(Date.now() + IMPERSONATION_TTL_MS).toUTCString();
  const baseAttrs = `Path=/; Max-Age=${IMPERSONATION_TTL_SEC}; Expires=${expiresHttpDate}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${IMPERSONATION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append(
      'Set-Cookie',
      `${IMPERSONATION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; SameSite=Lax`
    );
  }
}

export function clearImpersonationCookie(req: Request, res: Response): void {
  const expiredDate = 'Thu, 01 Jan 1970 00:00:00 GMT';
  const baseAttrs = `Path=/; Max-Age=0; Expires=${expiredDate}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${IMPERSONATION_COOKIE_NAME}=; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append('Set-Cookie', `${IMPERSONATION_COOKIE_NAME}=; ${baseAttrs}; SameSite=Lax`);
  }
}

export function verifyImpersonationToken(token: string | null): {
  valid: boolean;
  payload?: ImpersonationTokenPayload;
  record?: import('../types.ts').ImpersonationSessionRecord;
  error?: string;
} {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Token impersonation tidak tersedia.' };
  }
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    return { valid: false, error: 'Format token impersonation tidak valid.' };
  }
  const [encodedPayload, nonce, sig] = parts;
  let signingSecret: string;
  try {
    signingSecret = resolveSigningSecretOrThrow();
  } catch {
    return { valid: false, error: 'Konfigurasi session secret belum siap.' };
  }

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(`${encodedPayload}.${nonce}`)
    .digest('base64url');
  if (!safeEqualString(sig, expectedSig)) {
    return { valid: false, error: 'Tanda tangan token impersonation tidak valid.' };
  }

  let payload: ImpersonationTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, error: 'Payload token impersonation rusak.' };
  }
  if (!payload?.impId || !payload?.clientId || !payload?.exp) {
    return { valid: false, error: 'Token impersonation tidak lengkap.' };
  }
  if (Date.now() >= payload.exp) {
    return { valid: false, error: 'Sesi View as Client telah kedaluwarsa.' };
  }

  const tokenHash = sha256Hex(token.trim());
  const sessionRecord = adminStore.findImpersonationSession(payload.impId, tokenHash);
  if (!sessionRecord) {
    return { valid: false, error: 'Sesi View as Client tidak ditemukan.' };
  }
  if (sessionRecord.endedAt) {
    return { valid: false, error: 'Sesi View as Client telah diakhiri.' };
  }
  if (Date.now() >= Date.parse(sessionRecord.expiresAt)) {
    adminStore.endImpersonationSession(sessionRecord.id, 'expired');
    return { valid: false, error: 'Sesi View as Client telah kedaluwarsa.' };
  }

  return { valid: true, payload, record: sessionRecord };
}

