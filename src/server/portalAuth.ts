import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { pool, ensurePortalSessionsTable, isServerlessRuntime } from './db.ts';
import { adminStore, type StoredPortalSession } from './adminStore.ts';
import {
  isProductionAuthEnvironment,
  validateSessionSecretConfig,
  sha256Hex,
  verifyAdminCsrf,
} from './adminAuth.ts';

export const PORTAL_SESSION_COOKIE_NAME = 'st_portal_session';
export const PORTAL_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const PORTAL_SESSION_TTL_SEC = Math.floor(PORTAL_SESSION_TTL_MS / 1000);
const PORTAL_ACTIVITY_TOUCH_INTERVAL_MS = 60 * 1000;
const MIN_SESSION_SECRET_LENGTH = 32;

let cachedDevPortalSecret: string | null = null;

export interface PortalSessionPayload {
  sid: string;
  clientId: string;
  authMethod: 'portal_email' | 'portal_code';
  iat: number;
  exp: number;
}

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

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function resolvePortalSigningSecretOrThrow(): string {
  const check = validateSessionSecretConfig();
  if (!check.valid) {
    throw new Error(check.error || 'SESSION_SECRET tidak valid.');
  }
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= MIN_SESSION_SECRET_LENGTH) {
    return envSecret;
  }
  if (cachedDevPortalSecret) {
    return cachedDevPortalSecret;
  }
  cachedDevPortalSecret = adminStore.getOrCreateAdminSigningSecret();
  return cachedDevPortalSecret;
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

function extractCookieValues(req: Request, cookieName: string): string[] {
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

export function extractPortalSessionToken(req: Request): string | null {
  const tokens = extractCookieValues(req, PORTAL_SESSION_COOKIE_NAME);
  return tokens.length > 0 ? tokens[0] : null;
}

export function setPortalSessionCookie(req: Request, res: Response, token: string): void {
  const expiresHttpDate = new Date(Date.now() + PORTAL_SESSION_TTL_MS).toUTCString();
  const baseAttrs = `Path=/; Max-Age=${PORTAL_SESSION_TTL_SEC}; Expires=${expiresHttpDate}; HttpOnly`;
  if (isHttpsRequest(req) || isProductionAuthEnvironment()) {
    res.append(
      'Set-Cookie',
      `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append(
      'Set-Cookie',
      `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${baseAttrs}; SameSite=Lax`
    );
  }
}

export function clearPortalSessionCookie(req: Request, res: Response): void {
  const expiredDate = 'Thu, 01 Jan 1970 00:00:00 GMT';
  const baseAttrs = `Path=/; Max-Age=0; Expires=${expiredDate}; HttpOnly`;
  if (isHttpsRequest(req) || isProductionAuthEnvironment()) {
    res.append(
      'Set-Cookie',
      `${PORTAL_SESSION_COOKIE_NAME}=; ${baseAttrs}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append('Set-Cookie', `${PORTAL_SESSION_COOKIE_NAME}=; ${baseAttrs}; SameSite=Lax`);
  }
}

export function verifyPortalCsrf(req: Request): boolean {
  return verifyAdminCsrf(req);
}

function buildSignedPortalToken(params: {
  clientId: string;
  authMethod: 'portal_email' | 'portal_code';
  nowMs?: number;
}): { rawToken: string; tokenHash: string; payload: PortalSessionPayload } {
  const signingSecret = resolvePortalSigningSecretOrThrow();
  const now = params.nowMs ?? Date.now();
  const sid = `prt_sess_${crypto.randomBytes(16).toString('hex')}`;
  const nonce = crypto.randomBytes(32).toString('base64url');
  const payload: PortalSessionPayload = {
    sid,
    clientId: params.clientId,
    authMethod: params.authMethod,
    iat: now,
    exp: now + PORTAL_SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const body = `${encodedPayload}.${nonce}`;
  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(`portal:${body}`)
    .digest('base64url');
  const rawToken = `${body}.${signature}`;
  return { rawToken, tokenHash: sha256Hex(rawToken), payload };
}

function parseSignedPortalToken(token: string): PortalSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [encodedPayload, nonce, sig] = parts;
  if (!encodedPayload || !nonce || !sig) return null;

  let signingSecret: string;
  try {
    signingSecret = resolvePortalSigningSecretOrThrow();
  } catch {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(`portal:${encodedPayload}.${nonce}`)
    .digest('base64url');
  if (!safeEqualString(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as PortalSessionPayload;
    if (!payload?.sid || !payload?.clientId || !payload?.exp) return null;
    if (payload.authMethod !== 'portal_email' && payload.authMethod !== 'portal_code') return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createPortalSession(params: {
  clientId: string;
  authMethod: 'portal_email' | 'portal_code';
  req?: Request;
}): Promise<{ token: string; session: PortalSessionPayload; expiresAt: string }> {
  if (isServerlessRuntime() && process.env.NODE_ENV !== 'test' && !pool) {
    throw new Error('DATABASE_URL belum dikonfigurasi untuk menyimpan sesi Portal Klien.');
  }

  const now = Date.now();
  const { rawToken, tokenHash, payload } = buildSignedPortalToken({
    clientId: params.clientId,
    authMethod: params.authMethod,
    nowMs: now,
  });

  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(payload.exp).toISOString();
  const sessionRecord: StoredPortalSession = {
    id: payload.sid,
    clientId: payload.clientId,
    tokenHash,
    authMethod: payload.authMethod,
    ipAddress: params.req ? getClientIp(params.req) : undefined,
    userAgent: params.req ? getUserAgent(params.req) : undefined,
    createdAt,
    expiresAt,
    lastActivityAt: createdAt,
    revokedAt: null,
    revokeReason: null,
  };

  if (pool) {
    const ready = await ensurePortalSessionsTable();
    if (!ready) {
      throw new Error('Tabel portal_sessions PostgreSQL tidak tersedia.');
    }
    await pool.query(
      `INSERT INTO portal_sessions (
        id, client_id, token_hash, auth_method, ip_address, user_agent,
        created_at, expires_at, last_activity_at, revoked_at, revoke_reason
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NULL, NULL)`,
      [
        sessionRecord.id,
        sessionRecord.clientId,
        sessionRecord.tokenHash,
        sessionRecord.authMethod,
        sessionRecord.ipAddress || null,
        sessionRecord.userAgent || null,
        sessionRecord.createdAt,
        sessionRecord.expiresAt,
        sessionRecord.lastActivityAt,
      ]
    );
  } else {
    adminStore.upsertPortalSession(sessionRecord);
  }

  return { token: rawToken, session: payload, expiresAt };
}

export async function verifyPortalSessionToken(token: string): Promise<{
  valid: boolean;
  statusCode?: 401 | 503;
  error?: string;
  session?: PortalSessionPayload;
  expiresAt?: string;
}> {
  const secretCheck = validateSessionSecretConfig();
  if (!secretCheck.valid) {
    return {
      valid: false,
      statusCode: 503,
      error: secretCheck.error,
    };
  }

  const payload = parseSignedPortalToken(token);
  if (!payload) {
    return {
      valid: false,
      statusCode: 401,
      error: 'Sesi Portal Klien tidak valid. Silakan login kembali.',
    };
  }

  const now = Date.now();
  if (now >= payload.exp) {
    return {
      valid: false,
      statusCode: 401,
      error: 'Sesi Portal Klien telah kedaluwarsa. Silakan login kembali.',
    };
  }

  const tokenHash = sha256Hex(token.trim());

  if (pool) {
    try {
      const ready = await ensurePortalSessionsTable();
      if (!ready) {
        throw new Error('portal_sessions table unavailable');
      }
      const res = await pool.query(
        `SELECT id, client_id, auth_method, expires_at, last_activity_at, revoked_at
         FROM portal_sessions
         WHERE token_hash = $1
         LIMIT 1`,
        [tokenHash]
      );
      if (res.rows.length === 0) {
        return {
          valid: false,
          statusCode: 401,
          error: 'Sesi Portal Klien tidak ditemukan. Silakan login kembali.',
        };
      }
      const row = res.rows[0];
      if (row.revoked_at) {
        return {
          valid: false,
          statusCode: 401,
          error: 'Sesi Portal Klien telah diakhiri. Silakan login kembali.',
        };
      }
      const dbExpiresMs = new Date(row.expires_at).getTime();
      if (!Number.isFinite(dbExpiresMs) || now >= dbExpiresMs) {
        return {
          valid: false,
          statusCode: 401,
          error: 'Sesi Portal Klien telah kedaluwarsa. Silakan login kembali.',
        };
      }
      const lastActivityMs = row.last_activity_at ? new Date(row.last_activity_at).getTime() : 0;
      if (now - lastActivityMs > PORTAL_ACTIVITY_TOUCH_INTERVAL_MS) {
        pool
          .query('UPDATE portal_sessions SET last_activity_at = $1 WHERE id = $2', [
            new Date(now).toISOString(),
            row.id,
          ])
          .catch(() => undefined);
      }
      return {
        valid: true,
        session: {
          sid: row.id,
          clientId: row.client_id,
          authMethod: row.auth_method === 'portal_email' ? 'portal_email' : 'portal_code',
          iat: payload.iat,
          exp: dbExpiresMs,
        },
        expiresAt: new Date(dbExpiresMs).toISOString(),
      };
    } catch (err: any) {
      console.error('[PortalAuth] PostgreSQL session verification unavailable:', err?.message);
      return {
        valid: false,
        statusCode: 503,
        error: 'Layanan verifikasi sesi sementara tidak tersedia. Silakan coba lagi.',
      };
    }
  }

  const stored = adminStore.findPortalSessionByTokenHash(tokenHash);
  if (!stored) {
    return {
      valid: false,
      statusCode: 401,
      error: 'Sesi Portal Klien tidak ditemukan. Silakan login kembali.',
    };
  }
  if (stored.revokedAt) {
    return {
      valid: false,
      statusCode: 401,
      error: 'Sesi Portal Klien telah diakhiri. Silakan login kembali.',
    };
  }
  const expMs = Date.parse(stored.expiresAt);
  if (!Number.isFinite(expMs) || now >= expMs) {
    return {
      valid: false,
      statusCode: 401,
      error: 'Sesi Portal Klien telah kedaluwarsa. Silakan login kembali.',
    };
  }
  const lastActivityMs = Date.parse(stored.lastActivityAt);
  if (!Number.isFinite(lastActivityMs) || now - lastActivityMs > PORTAL_ACTIVITY_TOUCH_INTERVAL_MS) {
    adminStore.touchPortalSession(stored.id, new Date(now).toISOString());
  }

  return {
    valid: true,
    session: {
      sid: stored.id,
      clientId: stored.clientId,
      authMethod: stored.authMethod,
      iat: payload.iat,
      exp: expMs,
    },
    expiresAt: stored.expiresAt,
  };
}

export async function revokePortalSessionByToken(
  token: string,
  reason = 'logout'
): Promise<void> {
  if (!token || typeof token !== 'string') return;
  const tokenHash = sha256Hex(token.trim());
  if (pool) {
    try {
      const ready = await ensurePortalSessionsTable();
      if (ready) {
        await pool.query(
          'UPDATE portal_sessions SET revoked_at = NOW(), revoke_reason = $1 WHERE token_hash = $2 AND revoked_at IS NULL',
          [reason, tokenHash]
        );
      }
    } catch (err: any) {
      console.error('[PortalAuth] Failed revoking portal session in PostgreSQL:', err?.message);
    }
  } else {
    adminStore.revokePortalSessionByTokenHash(tokenHash, reason);
  }
}
