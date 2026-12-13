import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { pool } from './db.ts';
import { adminStore, type StoredAdminCredential } from './adminStore.ts';

export interface AdminUserSession {
  email: string;
  name: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
  cv: number;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MIN_ADMIN_PASSWORD_LENGTH = 12;
const revokedTokens = new Set<string>();

let cachedSigningSecret: string | null = null;
let warnedMissingSessionSecret = false;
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

export function checkLoginRateLimit(req: Request): { allowed: boolean; retryAfterSec?: number } {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 min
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
  const windowMs = 15 * 60 * 1000; // 15 min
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

function sha256Hex(value: string): string {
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
 * Synchronizes signing key, claimed admin credential, and consumed recovery hashes from PostgreSQL.
 */
export async function ensureAdminAuthReady(): Promise<void> {
  await adminStore.waitForReady();

  // 1. Ensure permanent signing secret when SESSION_SECRET env var is unset
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (!envSecret || envSecret.length < 16) {
    if (pool && !cachedSigningSecret) {
      try {
        const res = await pool.query('SELECT value FROM app_state WHERE key = $1', ['admin_signing_secret']);
        if (res.rows.length > 0 && typeof res.rows[0].value?.secret === 'string' && res.rows[0].value.secret.length >= 32) {
          cachedSigningSecret = res.rows[0].value.secret;
          adminStore.setAdminSigningSecret(cachedSigningSecret);
        } else {
          const generated = adminStore.getOrCreateAdminSigningSecret();
          await pool.query(
            'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO NOTHING',
            ['admin_signing_secret', JSON.stringify({ secret: generated })]
          );
          const reread = await pool.query('SELECT value FROM app_state WHERE key = $1', ['admin_signing_secret']);
          const canonical = reread.rows[0]?.value?.secret || generated;
          cachedSigningSecret = canonical;
          adminStore.setAdminSigningSecret(canonical);
        }
      } catch {
        cachedSigningSecret = adminStore.getOrCreateAdminSigningSecret();
      }
    } else if (!cachedSigningSecret) {
      cachedSigningSecret = adminStore.getOrCreateAdminSigningSecret();
    }
  }

  // 2. Sync claimed admin credential & credential version from PostgreSQL
  if (pool) {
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

    // 3. Sync consumed recovery token hashes from PostgreSQL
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

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!warnedMissingSessionSecret && process.env.NODE_ENV === 'production') {
    warnedMissingSessionSecret = true;
    console.warn('[AdminAuth] SESSION_SECRET env var not configured; using persisted server signing key.');
  }
  if (cachedSigningSecret) {
    return cachedSigningSecret;
  }
  cachedSigningSecret = adminStore.getOrCreateAdminSigningSecret();
  return cachedSigningSecret;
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
}> {
  await ensureAdminAuthReady();
  const recoveryConfigured = isAdminRecoveryTokenConfigured();
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    return {
      configured: true,
      needsSetup: false,
      mode: 'env',
      adminEmailHint: envCfg.email,
      envPasswordLocked: true,
      recoveryConfigured,
    };
  }

  const claimed = await loadClaimedCredential();
  if (claimed) {
    return {
      configured: true,
      needsSetup: false,
      mode: 'claimed',
      adminEmailHint: claimed.email,
      envPasswordLocked: false,
      recoveryConfigured,
    };
  }

  const defaultEmail = (process.env.ADMIN_EMAIL || 'admin@smarttech.id').trim().toLowerCase();
  return {
    configured: false,
    needsSetup: true,
    mode: 'unclaimed',
    adminEmailHint: defaultEmail,
    envPasswordLocked: false,
    recoveryConfigured,
  };
}

export async function setupFirstAdmin(email: string, password: string, name?: string): Promise<{
  success: boolean;
  statusCode?: number;
  error?: string;
  token?: string;
  user?: { email: string; name: string; role: 'admin' };
}> {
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

    const token = issueAdminToken({ email: cred.email, name: cred.name, credentialVersion: cred.credentialVersion });
    return {
      success: true,
      token,
      user: { email: cred.email, name: cred.name, role: 'admin' as const },
    };
  });

  setupLock = run.catch(() => undefined);
  return run;
}

export async function verifyAdminLogin(email: string, password: string): Promise<{
  success: boolean;
  error?: string;
  token?: string;
  user?: { email: string; name: string; role: 'admin' };
}> {
  await ensureAdminAuthReady();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { success: false, error: 'Email dan kata sandi wajib diisi.' };
  }

  // 1. Environment variable passcode always takes precedence when configured
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    const emailMatches = safeEqualDigest(cleanEmail, envCfg.email);
    const passMatches = safeEqualDigest(password, envCfg.password);
    if (emailMatches && passMatches) {
      const token = issueAdminToken({ email: envCfg.email, name: 'Administrator Smart Tech' });
      adminStore.logActivity(envCfg.email, 'Auth', 'Login Admin', 'Masuk ke CRM Dashboard Smart Tech');
      return {
        success: true,
        token,
        user: { email: envCfg.email, name: 'Administrator Smart Tech', role: 'admin' },
      };
    }
    return { success: false, error: 'Email atau kata sandi admin salah.' };
  }

  // 2. Claimed credential hash (PostgreSQL primary -> adminStore fallback)
  const claimed = await loadClaimedCredential();
  if (!claimed) {
    return {
      success: false,
      error: 'Email atau kata sandi admin salah.',
    };
  }

  // Always compute scrypt hash regardless of email match to avoid timing side-channel
  const emailMatches = safeEqualDigest(cleanEmail, claimed.email.trim().toLowerCase());
  const { hash } = hashPassword(password, claimed.salt);
  const hashMatches = safeEqualString(hash, claimed.hash);

  if (!emailMatches || !hashMatches) {
    return { success: false, error: 'Email atau kata sandi admin salah.' };
  }

  const credVersion = claimed.credentialVersion ?? adminStore.getAdminCredentialVersion();
  const token = issueAdminToken({
    email: claimed.email,
    name: claimed.name,
    credentialVersion: credVersion,
  });
  adminStore.logActivity(claimed.email, 'Auth', 'Login Admin', 'Masuk ke CRM Dashboard Smart Tech');
  return {
    success: true,
    token,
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
    revokedTokens.clear();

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

export function issueAdminToken(user: {
  email: string;
  name: string;
  credentialVersion?: number;
}): string {
  const now = Date.now();
  const payload: AdminUserSession = {
    email: user.email,
    name: user.name,
    role: 'admin',
    iat: now,
    exp: now + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
    cv: user.credentialVersion ?? adminStore.getAdminCredentialVersion(),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminToken(token: string): AdminUserSession | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  if (!safeEqualString(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as AdminUserSession;
    if (!payload || payload.role !== 'admin' || !payload.exp || !payload.jti) return null;
    if (Date.now() > payload.exp) return null;
    if (revokedTokens.has(payload.jti)) return null;
    const tokenCv = typeof payload.cv === 'number' ? payload.cv : 1;
    if (tokenCv < adminStore.getAdminCredentialVersion()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function revokeAdminToken(token: string): void {
  const session = verifyAdminToken(token);
  if (session) {
    revokedTokens.add(session.jti);
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function requireAdminAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await ensureAdminAuthReady();
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Autentikasi diperlukan. Silakan login ke CRM Dashboard Admin terlebih dahulu.',
      });
      return;
    }

    const session = verifyAdminToken(token);
    if (!session) {
      res.status(401).json({
        success: false,
        error: 'Sesi admin tidak valid atau telah kedaluwarsa. Silakan login ulang.',
      });
      return;
    }

    (req as any).adminUser = session;
    next();
  } catch (err) {
    next(err);
  }
}
