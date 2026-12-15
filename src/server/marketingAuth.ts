import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { adminStore } from './adminStore.ts';
import type { MarketingAccountPublic } from '../types.ts';

export interface MarketingUserSession {
  sid: string;
  marketingId: string;
  email: string;
  name: string;
  referralCode: string;
  role: 'marketing';
  iat: number;
  exp: number;
}

export const MARKETING_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MIN_SECRET_LENGTH = 32;

const marketingLoginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function checkMarketingLoginRateLimit(req: Request): { allowed: boolean; retryAfterSec?: number } {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = process.env.NODE_ENV === 'test' ? 50 : 12;

  const entry = marketingLoginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    marketingLoginAttempts.set(ip, { count: 1, resetAt: now + windowMs });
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

export function resetMarketingLoginRateLimit(req: Request): void {
  marketingLoginAttempts.delete(getClientIp(req));
}

export function hashMarketingPassword(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

export function verifyMarketingPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const bufA = Buffer.from(derived, 'hex');
  const bufB = Buffer.from(expectedHash, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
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

function resolveMarketingSigningSecret(): string {
  const mktSecret = (process.env.MARKETING_SESSION_SECRET || '').trim();
  if (mktSecret.length >= MIN_SECRET_LENGTH) return mktSecret;

  const appSecret = (process.env.SESSION_SECRET || '').trim();
  if (appSecret.length >= MIN_SECRET_LENGTH) return appSecret;

  return adminStore.getOrCreateAdminSigningSecret();
}

export function issueMarketingToken(account: {
  id: string;
  email: string;
  name: string;
  referralCode: string;
}): { token: string; expiresAt: string; session: MarketingUserSession } {
  const secret = resolveMarketingSigningSecret();
  const now = Date.now();
  const sid = `mk_sess_${crypto.randomBytes(16).toString('hex')}`;
  const nonce = crypto.randomBytes(24).toString('base64url');
  const payload: MarketingUserSession = {
    sid,
    marketingId: account.id,
    email: account.email,
    name: account.name,
    referralCode: account.referralCode,
    role: 'marketing',
    iat: now,
    exp: now + MARKETING_SESSION_TTL_MS,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const body = `${encodedPayload}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const token = `${body}.${sig}`;
  const tokenHash = sha256Hex(token);
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(payload.exp).toISOString();

  adminStore.upsertMarketingSession({
    id: sid,
    marketingId: account.id,
    email: account.email,
    tokenHash,
    createdAt,
    expiresAt,
    revokedAt: null,
  });

  return { token, expiresAt, session: payload };
}

export function revokeMarketingToken(token: string): void {
  if (!token || typeof token !== 'string') return;
  adminStore.revokeMarketingSessionByTokenHash(sha256Hex(token.trim()));
}

export function verifyMarketingToken(token: string): {
  valid: boolean;
  code?: string;
  error?: string;
  session?: MarketingUserSession;
  account?: MarketingAccountPublic;
} {
  if (!token || typeof token !== 'string') {
    return { valid: false, code: 'MARKETING_AUTH_REQUIRED', error: 'Token sesi marketing tidak ditemukan.' };
  }

  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    return { valid: false, code: 'MARKETING_SESSION_INVALID', error: 'Format sesi marketing tidak valid.' };
  }

  const [encodedPayload, nonce, sig] = parts;
  if (!encodedPayload || !nonce || !sig) {
    return { valid: false, code: 'MARKETING_SESSION_INVALID', error: 'Token sesi marketing tidak lengkap.' };
  }

  const secret = resolveMarketingSigningSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(`${encodedPayload}.${nonce}`).digest('base64url');
  if (!safeEqualString(sig, expectedSig)) {
    return { valid: false, code: 'MARKETING_SESSION_INVALID', error: 'Tanda tangan sesi marketing tidak valid.' };
  }

  let payload: MarketingUserSession;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as MarketingUserSession;
  } catch {
    return { valid: false, code: 'MARKETING_SESSION_INVALID', error: 'Payload sesi marketing rusak.' };
  }

  if (!payload || payload.role !== 'marketing' || !payload.marketingId || !payload.sid || !payload.exp) {
    return { valid: false, code: 'MARKETING_SESSION_INVALID', error: 'Sesi marketing tidak valid.' };
  }

  if (Date.now() >= payload.exp) {
    return { valid: false, code: 'MARKETING_SESSION_EXPIRED', error: 'Sesi marketing telah berakhir. Silakan login kembali.' };
  }

  const tokenHash = sha256Hex(token.trim());
  const storedSession = adminStore.findMarketingSessionByTokenHash(tokenHash);
  if (!storedSession || storedSession.revokedAt) {
    return { valid: false, code: 'MARKETING_SESSION_REVOKED', error: 'Sesi marketing sudah dicabut atau logout.' };
  }

  const account = adminStore.getMarketingAccountById(payload.marketingId);
  if (!account) {
    return { valid: false, code: 'MARKETING_ACCOUNT_NOT_FOUND', error: 'Akun marketing tidak ditemukan.' };
  }
  if (account.status !== 'active') {
    return { valid: false, code: 'MARKETING_ACCOUNT_INACTIVE', error: 'Akun marketing Anda sedang dinonaktifkan oleh Admin.' };
  }

  return {
    valid: true,
    session: payload,
    account: adminStore.sanitizeMarketingAccount(account),
  };
}

export async function requireMarketingAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await adminStore.syncFromPostgresIfStale();
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (!token) {
      res.status(401).json({
        success: false,
        code: 'MARKETING_AUTH_REQUIRED',
        error: 'Autentikasi marketing diperlukan. Silakan login terlebih dahulu.',
      });
      return;
    }

    const verified = verifyMarketingToken(token);
    if (!verified.valid || !verified.account || !verified.session) {
      res.status(401).json({
        success: false,
        code: verified.code || 'MARKETING_SESSION_INVALID',
        error: verified.error || 'Sesi marketing tidak valid.',
      });
      return;
    }

    (req as any).marketingUser = verified.account;
    (req as any).marketingSession = verified.session;
    (req as any).marketingToken = token;
    next();
  } catch (err) {
    next(err);
  }
}
