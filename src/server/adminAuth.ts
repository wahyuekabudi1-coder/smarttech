import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { pool } from './db.ts';
import { adminStore } from './adminStore.ts';

export interface AdminUserSession {
  email: string;
  name: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

interface StoredAdminCredential {
  email: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: string;
}

// Signing secret from environment or ephemeral 32-byte key
const SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const revokedTokens = new Set<string>();

// Brute-force login rate limiter per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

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
  const maxAttempts = 12;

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

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminConfig(): { email: string; password: string } | null {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (!envPass) return null;
  const envEmail = (process.env.ADMIN_EMAIL || 'admin@smarttech.id').trim().toLowerCase();
  return { email: envEmail, password: envPass };
}

async function loadClaimedCredential(): Promise<StoredAdminCredential | null> {
  // Check PostgreSQL first if available
  if (pool) {
    try {
      const res = await pool.query('SELECT value FROM app_state WHERE key = $1', ['admin_auth_cred']);
      if (res.rows.length > 0 && res.rows[0].value?.hash) {
        return res.rows[0].value as StoredAdminCredential;
      }
    } catch (_) {}
  }
  // Fallback to adminStore
  return adminStore.getAdminCredential();
}

async function saveClaimedCredential(cred: StoredAdminCredential): Promise<void> {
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

export async function getAdminAuthStatus(): Promise<{
  configured: boolean;
  needsSetup: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
  adminEmailHint?: string;
}> {
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    return {
      configured: true,
      needsSetup: false,
      mode: 'env',
      adminEmailHint: envCfg.email,
    };
  }

  const claimed = await loadClaimedCredential();
  if (claimed) {
    return {
      configured: true,
      needsSetup: false,
      mode: 'claimed',
      adminEmailHint: claimed.email,
    };
  }

  return {
    configured: false,
    needsSetup: true,
    mode: 'unclaimed',
  };
}

export async function setupFirstAdmin(email: string, password: string, name?: string): Promise<{
  success: boolean;
  error?: string;
  token?: string;
  user?: { email: string; name: string; role: 'admin' };
}> {
  const status = await getAdminAuthStatus();
  if (!status.needsSetup) {
    return {
      success: false,
      error: 'Akun admin sudah dikonfigurasi. Gunakan halaman login untuk masuk.',
    };
  }

  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: 'Email admin tidak valid.' };
  }
  if (!password || password.length < 8) {
    return { success: false, error: 'Kata sandi admin minimal 8 karakter.' };
  }

  const { salt, hash } = hashPassword(password);
  const cred: StoredAdminCredential = {
    email: cleanEmail,
    name: (name || 'Administrator Smart Tech').trim(),
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };

  await saveClaimedCredential(cred);
  adminStore.logActivity(cred.email, 'Auth', 'Inisialisasi Akun Admin', 'Password administrator pertama kali diklaim secara aman.');

  const token = issueAdminToken({ email: cred.email, name: cred.name });
  return {
    success: true,
    token,
    user: { email: cred.email, name: cred.name, role: 'admin' },
  };
}

export async function verifyAdminLogin(email: string, password: string): Promise<{
  success: boolean;
  error?: string;
  token?: string;
  user?: { email: string; name: string; role: 'admin' };
}> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { success: false, error: 'Email dan kata sandi wajib diisi.' };
  }

  // 1. Environment variable passcode always takes precedence when configured
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    const emailMatches = safeEqualString(cleanEmail, envCfg.email);
    const passMatches = safeEqualString(password, envCfg.password);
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

  // 2. Claimed first-run credential hash
  const claimed = await loadClaimedCredential();
  if (!claimed) {
    return {
      success: false,
      error: 'Akun admin belum diinisialisasi. Silakan lakukan aktivasi admin pertama kali.',
    };
  }

  const emailMatches = safeEqualString(cleanEmail, claimed.email);
  const { hash } = hashPassword(password, claimed.salt);
  const hashMatches = safeEqualString(hash, claimed.hash);

  if (!emailMatches || !hashMatches) {
    return { success: false, error: 'Email atau kata sandi admin salah.' };
  }

  const token = issueAdminToken({ email: claimed.email, name: claimed.name });
  adminStore.logActivity(claimed.email, 'Auth', 'Login Admin', 'Masuk ke CRM Dashboard Smart Tech');
  return {
    success: true,
    token,
    user: { email: claimed.email, name: claimed.name, role: 'admin' },
  };
}

export function issueAdminToken(user: { email: string; name: string }): string {
  const now = Date.now();
  const payload: AdminUserSession = {
    email: user.email,
    name: user.name,
    role: 'admin',
    iat: now,
    exp: now + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SIGNING_SECRET)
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
    .createHmac('sha256', SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!safeEqualString(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as AdminUserSession;
    if (!payload || payload.role !== 'admin' || !payload.exp || !payload.jti) return null;
    if (Date.now() > payload.exp) return null;
    if (revokedTokens.has(payload.jti)) return null;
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

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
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
}
