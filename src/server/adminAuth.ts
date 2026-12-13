import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { pool, ensureAdminSessionsTable } from './db.ts';
import { adminStore, type StoredAdminCredential, type StoredAdminSession } from './adminStore.ts';

export interface AdminUserSession {
  sid: string;
  email: string;
  name: string;
  role: 'admin';
  iat: number;
  exp: number;
  cv: number;
}

export type AdminAuthErrorCode =
  | 'ADMIN_AUTH_REQUIRED'
  | 'ADMIN_SESSION_INVALID'
  | 'ADMIN_SESSION_EXPIRED'
  | 'ADMIN_SESSION_REVOKED'
  | 'ADMIN_CSRF_INVALID'
  | 'SESSION_SECRET_NOT_CONFIGURED'
  | 'ADMIN_AUTH_UNAVAILABLE';

export const ADMIN_SESSION_COOKIE_NAME = 'st_admin_session';
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
export const ADMIN_SESSION_TTL_SEC = Math.floor(ADMIN_SESSION_TTL_MS / 1000);
const MIN_SESSION_SECRET_LENGTH = 32;
const MIN_ADMIN_PASSWORD_LENGTH = 12;
const ACTIVITY_TOUCH_INTERVAL_MS = 60 * 1000; // Update last_activity_at at most once per minute

let cachedDevSigningSecret: string | null = null;
let warnedStartupConfig = false;
let setupLock: Promise<unknown> = Promise.resolve();
let recoveryLock: Promise<unknown> = Promise.resolve();

// Brute-force login rate limiter per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
// Brute-force recovery rate limiter per IP
const recoveryAttempts = new Map<string, { count: number; resetAt: number }>();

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
          'Konfigurasi SESSION_SECRET tidak valid: gunakan string acak kriptografis minimal 32 karakter (misalnya 64 karakter hex dari openssl rand -hex 32) pada Environment Variables server.',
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
        'Konfigurasi server belum lengkap: environment variable SESSION_SECRET wajib diatur (minimal 32 karakter acak) di Vercel Environment Variables agar sesi admin stabil lintas instance.',
    };
  }

  return { valid: true, source: 'dev-persisted' };
}

export function validateAuthStartupConfig(): void {
  const check = validateSessionSecretConfig();
  if (!check.valid && !warnedStartupConfig) {
    warnedStartupConfig = true;
    console.error(`[AdminAuth] CRITICAL CONFIGURATION ERROR: ${check.error}`);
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

export function checkRecoveryRateLimit(req: Request): { allowed: boolean; retryAfterSec?: number } {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = process.env.NODE_ENV === 'test' ? 25 : 5;

  const entry = recoveryAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    recoveryAttempts.set(ip, { count: 1, resetAt: now + windowMs });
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

export function resetRecoveryRateLimit(req: Request): void {
  const ip = getClientIp(req);
  recoveryAttempts.delete(ip);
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

/**
 * Fixed-length SHA-256 timing-safe comparison so candidate length is never leaked.
 */
export function safeEqualDigest(a: string, b: string): boolean {
  const digA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digA, digB);
}

export function getEnvAdminConfig(): { email: string; password: string } | null {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (!envPass) return null;
  const envEmail = (process.env.ADMIN_EMAIL || 'admin@smarttech.id').trim().toLowerCase();
  return { email: envEmail, password: envPass };
}

export function getRecoveryTokenFromEnv(): string | null {
  const raw = process.env.ADMIN_RECOVERY_TOKEN?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function isAdminRecoveryTokenConfigured(): boolean {
  return Boolean(getRecoveryTokenFromEnv());
}

/**
 * Synchronizes claimed admin credential, consumed recovery hashes, and admin_sessions schema from PostgreSQL.
 */
export async function ensureAdminAuthReady(): Promise<void> {
  await adminStore.waitForReady();

  if (pool) {
    await ensureAdminSessionsTable();

    // Sync claimed admin credential & credential version from PostgreSQL
    try {
      const res = await pool.query('SELECT value FROM app_state WHERE key = $1', ['admin_auth_cred']);
      if (res.rows.length > 0 && res.rows[0].value?.hash) {
        const pgCred = res.rows[0].value as StoredAdminCredential;
        const localCred = adminStore.getAdminCredential();
        const pgVer = pgCred.credentialVersion ?? 1;
        const localVer = localCred?.credentialVersion ?? 1;
        if (!localCred || pgVer >= localVer) {
          adminStore.setAdminCredential(pgCred);
        }
      }
    } catch {
      // Fallback to local adminStore
    }

    // Sync consumed recovery token hashes from PostgreSQL
    try {
      const res = await pool.query('SELECT value FROM app_state WHERE key = $1', ['admin_recovery_state']);
      const pgHashes = res.rows[0]?.value?.consumedHashes;
      if (Array.isArray(pgHashes)) {
        for (const h of pgHashes) {
          if (typeof h === 'string' && h.length === 64) {
            adminStore.markRecoveryTokenHashConsumed(h);
          }
        }
      }
    } catch {
      // Fallback to local adminStore
    }
  }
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
  // Local non-production dev/test only: use persisted store secret (never ephemeral randomBytes per cold start)
  if (cachedDevSigningSecret) {
    return cachedDevSigningSecret;
  }
  cachedDevSigningSecret = adminStore.getOrCreateAdminSigningSecret();
  return cachedDevSigningSecret;
}

export async function loadClaimedCredential(): Promise<StoredAdminCredential | null> {
  if (pool) {
    try {
      const res = await pool.query('SELECT value FROM app_state WHERE key = $1', ['admin_auth_cred']);
      if (res.rows.length > 0 && res.rows[0].value?.hash) {
        return res.rows[0].value as StoredAdminCredential;
      }
    } catch {
      // Fallback to adminStore
    }
  }
  return adminStore.getAdminCredential();
}

export async function saveClaimedCredential(cred: StoredAdminCredential): Promise<void> {
  adminStore.setAdminCredential(cred);
  if (pool) {
    try {
      await pool.query(
        'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
        ['admin_auth_cred', JSON.stringify(cred)]
      );
    } catch (err: any) {
      console.error('[AdminAuth] Failed persisting admin credential to PostgreSQL:', err.message);
    }
  }
}

async function persistConsumedRecoveryHash(tokenHash: string): Promise<void> {
  adminStore.markRecoveryTokenHashConsumed(tokenHash);
  if (pool) {
    try {
      const hashes = adminStore.getConsumedRecoveryTokenHashes();
      await pool.query(
        'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
        ['admin_recovery_state', JSON.stringify({ consumedHashes: hashes })]
      );
    } catch (err: any) {
      console.error('[AdminAuth] Failed persisting recovery state to PostgreSQL:', err.message);
    }
  }
}

function isRecoveryHashConsumed(tokenHash: string): boolean {
  return adminStore.getConsumedRecoveryTokenHashes().includes(tokenHash);
}

export async function getAdminAuthStatus(): Promise<{
  configured: boolean;
  needsSetup: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
  adminEmailHint: string;
  envPasswordLocked: boolean;
  recoveryConfigured: boolean;
  sessionSecretConfigured: boolean;
  sessionConfigError?: string;
}> {
  await ensureAdminAuthReady();
  const secretCheck = validateSessionSecretConfig();
  const envEmailOverride = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    return {
      configured: true,
      needsSetup: false,
      mode: 'env',
      adminEmailHint: envCfg.email,
      envPasswordLocked: true,
      recoveryConfigured: false,
      sessionSecretConfigured: secretCheck.valid,
      ...(secretCheck.valid ? {} : { sessionConfigError: secretCheck.error }),
    };
  }

  const claimed = await loadClaimedCredential();
  if (claimed) {
    return {
      configured: true,
      needsSetup: false,
      mode: 'claimed',
      adminEmailHint: envEmailOverride || claimed.email,
      envPasswordLocked: false,
      recoveryConfigured: false,
      sessionSecretConfigured: secretCheck.valid,
      ...(secretCheck.valid ? {} : { sessionConfigError: secretCheck.error }),
    };
  }

  const defaultEmail = envEmailOverride || 'admin@smarttech.id';
  return {
    configured: false,
    needsSetup: false,
    mode: 'unclaimed',
    adminEmailHint: defaultEmail,
    envPasswordLocked: false,
    recoveryConfigured: false,
    sessionSecretConfigured: secretCheck.valid,
    ...(secretCheck.valid ? {} : { sessionConfigError: secretCheck.error }),
  };
}

function buildSignedSessionToken(params: {
  email: string;
  name: string;
  credentialVersion: number;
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
    cv: params.credentialVersion,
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
  credentialVersion?: number;
  req?: Request;
}): Promise<{
  token: string;
  session: AdminUserSession;
  expiresAt: string;
}> {
  await ensureAdminAuthReady();
  const cv = params.credentialVersion ?? adminStore.getAdminCredentialVersion();
  const now = Date.now();
  const { rawToken, tokenHash, payload } = buildSignedSessionToken({
    email: params.email,
    name: params.name,
    credentialVersion: cv,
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
    credentialVersion: cv,
    ipAddress,
    userAgent,
    createdAt,
    expiresAt,
    lastActivityAt: createdAt,
    revokedAt: null,
    revokeReason: null,
  };

  if (pool) {
    await ensureAdminSessionsTable();
    await pool.query(
      `INSERT INTO admin_sessions (
        id, admin_email, admin_name, role, token_hash, credential_version,
        ip_address, user_agent, created_at, expires_at, last_activity_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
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
 * Synchronous session-issuing helper preserved for existing integration tests.
 * Persists session hash to adminStore synchronously (and PostgreSQL asynchronously if connected).
 */
export function issueAdminToken(user: {
  email: string;
  name: string;
  credentialVersion?: number;
}): string {
  const cv = user.credentialVersion ?? adminStore.getAdminCredentialVersion();
  const now = Date.now();
  const { rawToken, tokenHash, payload } = buildSignedSessionToken({
    email: user.email,
    name: user.name,
    credentialVersion: cv,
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
    credentialVersion: cv,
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
            created_at, expires_at, last_activity_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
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

export async function setupFirstAdmin(
  email: string,
  password: string,
  name?: string,
  req?: Request
): Promise<{
  success: boolean;
  statusCode?: number;
  code?: string;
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

  const run = setupLock.then(async () => {
    const status = await getAdminAuthStatus();
    if (!status.needsSetup) {
      return {
        success: false,
        statusCode: 409,
        error: 'Akun admin sudah dikonfigurasi. Gunakan halaman login untuk masuk.',
      };
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, statusCode: 400, error: 'Email admin tidak valid.' };
    }
    if (!password || password.length < MIN_ADMIN_PASSWORD_LENGTH) {
      return {
        success: false,
        statusCode: 400,
        error: `Kata sandi admin minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
      };
    }
    if (password.length > 128) {
      return { success: false, statusCode: 400, error: 'Kata sandi terlalu panjang (maksimal 128 karakter).' };
    }

    const nowIso = new Date().toISOString();
    const { salt, hash } = hashPassword(password);
    const cred: StoredAdminCredential = {
      email: cleanEmail,
      name: (name || 'Administrator Smart Tech').trim(),
      salt,
      hash,
      createdAt: nowIso,
      credentialVersion: 1,
      passwordUpdatedAt: nowIso,
    };

    // Atomic first-claim guard in PostgreSQL if connected
    if (pool) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const insertRes = await client.query(
          `INSERT INTO app_state (key, value, updated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (key) DO NOTHING
           RETURNING key`,
          ['admin_auth_cred', JSON.stringify(cred)]
        );
        if (insertRes.rowCount === 0) {
          await client.query('ROLLBACK');
          return {
            success: false,
            statusCode: 409,
            error: 'Akun admin sudah dikonfigurasi. Gunakan halaman login untuk masuk.',
          };
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    adminStore.setAdminCredential(cred);
    adminStore.logActivity(
      cred.email,
      'Auth',
      'Inisialisasi Akun Admin',
      'Password administrator pertama kali diklaim secara aman.'
    );

    const created = await createAdminSession({
      email: cred.email,
      name: cred.name,
      credentialVersion: cred.credentialVersion,
      req,
    });
    return {
      success: true,
      token: created.token,
      expiresAt: created.expiresAt,
      user: { email: cred.email, name: cred.name, role: 'admin' as const },
    };
  });

  setupLock = run.catch(() => undefined);
  return run;
}

export async function verifyAdminLogin(
  email: string,
  password: string,
  req?: Request
): Promise<{
  success: boolean;
  statusCode?: number;
  code?: string;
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

  await ensureAdminAuthReady();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { success: false, statusCode: 400, error: 'Email dan kata sandi wajib diisi.' };
  }

  // 1. Environment variable passcode always takes precedence when configured
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    const emailMatches = safeEqualDigest(cleanEmail, envCfg.email);
    const passMatches = safeEqualDigest(password, envCfg.password);
    if (emailMatches && passMatches) {
      const created = await createAdminSession({
        email: envCfg.email,
        name: 'Administrator Smart Tech',
        credentialVersion: adminStore.getAdminCredentialVersion(),
        req,
      });
      adminStore.logActivity(envCfg.email, 'Auth', 'Login Admin', 'Masuk ke CRM Dashboard Smart Tech');
      return {
        success: true,
        token: created.token,
        expiresAt: created.expiresAt,
        user: { email: envCfg.email, name: 'Administrator Smart Tech', role: 'admin' },
      };
    }
    return { success: false, statusCode: 401, error: 'Email atau kata sandi admin salah.' };
  }

  // 2. Claimed credential hash (PostgreSQL primary -> adminStore fallback)
  const claimed = await loadClaimedCredential();
  if (!claimed) {
    return {
      success: false,
      statusCode: 401,
      error: 'Email atau kata sandi admin salah.',
    };
  }

  // Always compute scrypt hash regardless of email match to avoid timing side-channel
  const emailMatches = safeEqualDigest(cleanEmail, claimed.email.trim().toLowerCase());
  const { hash } = hashPassword(password, claimed.salt);
  const hashMatches = safeEqualString(hash, claimed.hash);

  if (!emailMatches || !hashMatches) {
    return { success: false, statusCode: 401, error: 'Email atau kata sandi admin salah.' };
  }

  const credVersion = claimed.credentialVersion ?? adminStore.getAdminCredentialVersion();
  const created = await createAdminSession({
    email: claimed.email,
    name: claimed.name,
    credentialVersion: credVersion,
    req,
  });
  adminStore.logActivity(claimed.email, 'Auth', 'Login Admin', 'Masuk ke CRM Dashboard Smart Tech');
  return {
    success: true,
    token: created.token,
    expiresAt: created.expiresAt,
    user: { email: claimed.email, name: claimed.name, role: 'admin' },
  };
}

export async function verifyRecoveryTokenCandidate(recoveryCode: string): Promise<{
  valid: boolean;
  statusCode?: number;
  code?: 'ENV_PASSWORD_LOCKED' | 'RECOVERY_NOT_CONFIGURED' | 'RECOVERY_TOKEN_CONSUMED' | 'INVALID_RECOVERY_TOKEN';
  error?: string;
  tokenHash?: string;
}> {
  await ensureAdminAuthReady();

  if (getEnvAdminConfig()) {
    return {
      valid: false,
      statusCode: 409,
      code: 'ENV_PASSWORD_LOCKED',
      error:
        'Password admin saat ini dikelola melalui environment variable ADMIN_PASSWORD di konfigurasi server (misalnya Vercel Environment Variables). Perbarui ADMIN_PASSWORD langsung di konfigurasi server lalu lakukan redeploy.',
    };
  }

  const expectedToken = getRecoveryTokenFromEnv();
  if (!expectedToken) {
    return {
      valid: false,
      statusCode: 503,
      code: 'RECOVERY_NOT_CONFIGURED',
      error:
        'ADMIN_RECOVERY_TOKEN belum dikonfigurasi pada server. Tambahkan environment variable ADMIN_RECOVERY_TOKEN di konfigurasi deployment (misalnya Vercel) untuk mengaktifkan pemulihan password.',
    };
  }

  const candidate = typeof recoveryCode === 'string' ? recoveryCode.trim() : '';
  if (!candidate) {
    return {
      valid: false,
      statusCode: 401,
      code: 'INVALID_RECOVERY_TOKEN',
      error: 'Recovery code tidak valid.',
    };
  }

  const expectedHash = sha256Hex(expectedToken);
  if (isRecoveryHashConsumed(expectedHash)) {
    return {
      valid: false,
      statusCode: 403,
      code: 'RECOVERY_TOKEN_CONSUMED',
      error:
        'Recovery token ini sudah digunakan dan telah diinvalidasi. Rotasi (ganti) ADMIN_RECOVERY_TOKEN di environment variables server sebelum melakukan pemulihan berikutnya.',
    };
  }

  if (!safeEqualDigest(candidate, expectedToken)) {
    return {
      valid: false,
      statusCode: 401,
      code: 'INVALID_RECOVERY_TOKEN',
      error: 'Recovery code tidak valid.',
    };
  }

  return { valid: true, tokenHash: expectedHash };
}

export async function revokeAllAdminSessions(reason = 'password_reset'): Promise<void> {
  adminStore.revokeAllAdminSessions(reason);
  if (pool) {
    try {
      await ensureAdminSessionsTable();
      await pool.query(
        'UPDATE admin_sessions SET revoked_at = NOW(), revoke_reason = $1 WHERE revoked_at IS NULL',
        [reason]
      );
    } catch (err: any) {
      console.error('[AdminAuth] Failed revoking all sessions in PostgreSQL:', err.message);
    }
  }
}

export async function revokeAdminSessionByToken(token: string, reason = 'logout'): Promise<void> {
  if (!token || typeof token !== 'string') return;
  const tokenHash = sha256Hex(token.trim());
  adminStore.revokeAdminSessionByTokenHash(tokenHash, reason);
  if (pool) {
    try {
      await ensureAdminSessionsTable();
      await pool.query(
        'UPDATE admin_sessions SET revoked_at = NOW(), revoke_reason = $1 WHERE token_hash = $2 AND revoked_at IS NULL',
        [reason, tokenHash]
      );
    } catch (err: any) {
      console.error('[AdminAuth] Failed revoking session in PostgreSQL:', err.message);
    }
  }
}

export async function resetAdminPasswordWithRecovery(params: {
  email: string;
  recoveryCode: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{
  success: boolean;
  statusCode?: number;
  code?: string;
  error?: string;
  email?: string;
  sessionsRevoked?: boolean;
  recoveryTokenInvalidated?: boolean;
}> {
  const run = recoveryLock.then(async () => {
    const cleanEmail = (params.email || '').trim().toLowerCase();
    const newPassword = typeof params.newPassword === 'string' ? params.newPassword : '';
    const confirmPassword = typeof params.confirmPassword === 'string' ? params.confirmPassword : '';

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, statusCode: 400, error: 'Email admin wajib diisi dengan format yang valid.' };
    }
    if (!newPassword || newPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
      return {
        success: false,
        statusCode: 400,
        error: `Password baru minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
      };
    }
    if (newPassword.length > 128) {
      return { success: false, statusCode: 400, error: 'Password baru terlalu panjang (maksimal 128 karakter).' };
    }
    if (newPassword !== confirmPassword) {
      return { success: false, statusCode: 400, error: 'Konfirmasi password tidak cocok.' };
    }

    const tokenCheck = await verifyRecoveryTokenCandidate(params.recoveryCode);
    if (!tokenCheck.valid || !tokenCheck.tokenHash) {
      return {
        success: false,
        statusCode: tokenCheck.statusCode || 401,
        code: tokenCheck.code,
        error: tokenCheck.error || 'Email admin atau recovery code tidak valid.',
      };
    }

    const existingCred = await loadClaimedCredential();
    const authoritativeEmail = (
      existingCred?.email ||
      process.env.ADMIN_EMAIL ||
      'admin@smarttech.id'
    )
      .trim()
      .toLowerCase();

    if (!safeEqualDigest(cleanEmail, authoritativeEmail)) {
      return {
        success: false,
        statusCode: 401,
        error: 'Email admin atau recovery code tidak valid.',
      };
    }

    const nowIso = new Date().toISOString();
    const nextVersion = adminStore.bumpAdminCredentialVersion();
    const { salt, hash } = hashPassword(newPassword);

    const updatedCred: StoredAdminCredential = {
      email: authoritativeEmail,
      name: existingCred?.name || 'Administrator Smart Tech',
      salt,
      hash,
      createdAt: existingCred?.createdAt || nowIso,
      credentialVersion: nextVersion,
      passwordUpdatedAt: nowIso,
    };

    await saveClaimedCredential(updatedCred);
    await persistConsumedRecoveryHash(tokenCheck.tokenHash);
    await revokeAllAdminSessions('password_reset');

    adminStore.logActivity(
      authoritativeEmail,
      'Auth',
      'Reset Password Admin',
      'Password administrator diperbarui melalui recovery token; semua sesi sebelumnya dicabut dan recovery token diinvalidasi.'
    );

    return {
      success: true,
      email: authoritativeEmail,
      sessionsRevoked: true,
      recoveryTokenInvalidated: true,
    };
  });

  recoveryLock = run.catch(() => undefined);
  return run;
}

export async function consumeRecoveryTokenIfAuthorized(recoveryCode: string): Promise<{
  valid: boolean;
  statusCode?: number;
  code?: string;
  error?: string;
  markConsumed: () => Promise<void>;
}> {
  const check = await verifyRecoveryTokenCandidate(recoveryCode);
  if (!check.valid || !check.tokenHash) {
    return {
      valid: false,
      statusCode: check.statusCode,
      code: check.code,
      error: check.error,
      markConsumed: async () => undefined,
    };
  }
  const hashToConsume = check.tokenHash;
  return {
    valid: true,
    markConsumed: async () => {
      await persistConsumedRecoveryHash(hashToConsume);
    },
  };
}

function parseSignedTokenParts(token: string): {
  payload: AdminUserSession;
} | null {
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
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as AdminUserSession;
    if (!payload || payload.role !== 'admin' || !payload.exp || !payload.sid || !payload.email) {
      return null;
    }
    return { payload };
  } catch {
    return null;
  }
}

/**
 * Synchronous cryptographic + local-store session check.
 * Production route middleware ALWAYS uses async `verifyAdminSessionToken` (backed by PostgreSQL).
 */
export function verifyAdminToken(token: string): AdminUserSession | null {
  const parsed = parseSignedTokenParts(token);
  if (!parsed) return null;
  const { payload } = parsed;
  if (Date.now() > payload.exp) return null;

  const tokenCv = typeof payload.cv === 'number' ? payload.cv : 1;
  if (tokenCv < adminStore.getAdminCredentialVersion()) return null;

  const stored = adminStore.findAdminSessionByTokenHash(sha256Hex(token.trim()));
  if (stored) {
    if (stored.revokedAt) return null;
    if (Date.now() >= Date.parse(stored.expiresAt)) return null;
  }

  return payload;
}

export async function verifyAdminSessionToken(token: string): Promise<{
  valid: boolean;
  statusCode?: number;
  code?: AdminAuthErrorCode;
  error?: string;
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

  await ensureAdminAuthReady();

  const parsed = parseSignedTokenParts(token);
  if (!parsed) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_INVALID',
      error: 'Sesi admin tidak valid atau tanda tangan sesi tidak cocok. Silakan login ulang.',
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
  const currentCv = adminStore.getAdminCredentialVersion();

  if (pool) {
    try {
      await ensureAdminSessionsTable();
      const res = await pool.query(
        `SELECT id, admin_email, admin_name, role, credential_version, expires_at, last_activity_at, revoked_at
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
          error: 'Sesi admin tidak ditemukan di penyimpanan server. Silakan login ulang.',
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
          error: 'Sesi admin telah dicabut. Silakan login kembali.',
        };
      }

      const rowCv = typeof row.credential_version === 'number' ? row.credential_version : 1;
      if (rowCv < currentCv) {
        return {
          valid: false,
          statusCode: 401,
          code: 'ADMIN_SESSION_REVOKED',
          error: 'Sesi admin lama dicabut setelah pembaruan keamanan. Silakan login kembali.',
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
          .query('UPDATE admin_sessions SET last_activity_at = $1 WHERE id = $2', [lastActivityIso, row.id])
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
          cv: rowCv,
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

  // Fallback for local dev/test when PostgreSQL is not configured
  const stored = adminStore.findAdminSessionByTokenHash(tokenHash);
  if (!stored) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_INVALID',
      error: 'Sesi admin tidak ditemukan. Silakan login ulang.',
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
  if (stored.revokedAt || stored.credentialVersion < currentCv) {
    return {
      valid: false,
      statusCode: 401,
      code: 'ADMIN_SESSION_REVOKED',
      error: 'Sesi admin telah dicabut. Silakan login kembali.',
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
      cv: stored.credentialVersion,
    },
    expiresAt: stored.expiresAt,
    lastActivityAt: lastActivityIso,
  };
}

export function revokeAdminToken(token: string): void {
  if (!token) return;
  revokeAdminSessionByToken(token, 'logout').catch(() => undefined);
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header || typeof header !== 'string') return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const val = authHeader.slice(7).trim();
    return val.length > 0 ? val : null;
  }
  return null;
}

export function extractAdminSessionToken(req: Request): {
  token: string | null;
  source: 'cookie' | 'bearer' | null;
} {
  const cookies = parseCookies(req);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return { token: cookieToken.trim(), source: 'cookie' };
  }
  const bearer = extractBearerToken(req);
  if (bearer) {
    return { token: bearer, source: 'bearer' };
  }
  return { token: null, source: null };
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').toLowerCase();
  return proto.includes('https') || Boolean(req.secure);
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

/**
 * Verifies same-origin CSRF protection for cookie-authenticated state-changing requests.
 */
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
    const { token, source } = extractAdminSessionToken(req);
    if (!token) {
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
        error: 'Autentikasi diperlukan. Silakan login ke CRM Dashboard Admin terlebih dahulu.',
      });
      return;
    }

    if (source === 'cookie' && MUTATING_METHODS.has(req.method.toUpperCase())) {
      if (!verifyAdminCsrf(req)) {
        res.status(403).json({
          success: false,
          code: 'ADMIN_CSRF_INVALID',
          error: 'Permintaan mutasi ditolak oleh perlindungan keamanan origin/CSRF.',
        });
        return;
      }
    }

    const result = await verifyAdminSessionToken(token);
    if (!result.valid || !result.session) {
      res.status(result.statusCode || 401).json({
        success: false,
        code: result.code || 'ADMIN_SESSION_INVALID',
        error: result.error || 'Sesi admin tidak valid atau telah berakhir. Silakan login ulang.',
      });
      return;
    }

    (req as any).adminUser = result.session;
    (req as any).adminSessionMeta = {
      expiresAt: result.expiresAt,
      lastActivityAt: result.lastActivityAt,
    };
    next();
  } catch (err) {
    next(err);
  }
}
