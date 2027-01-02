import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { validateDemoProductAccessUrl } from '../lib/demoRequestWhatsApp.ts';

/**
 * Server-Side Cryptographically Signed Demo Access Session Manager
 *
 * - Default demo preview validity: strictly 7 × 24 hours (168 hours) on server UTC clock.
 * - Signs opaque session payloads with HMAC-SHA256 using server-side secret.
 * - Maps each unlocked demo slug to its authoritative persistent Request ID in AdminStore
 *   so expiration, admin extensions, and immediate revocations are enforced server-side.
 * - Never places tokens or PII in URLs.
 */

export interface DemoSessionGrantRef {
  requestId: string;
  demoSlug: string;
  sessionId?: string;
  accessPath?: 'GENERATED' | 'REQUEST_APPROVED';
  expiresAtMs?: number;
}

export interface DemoAccessSessionPayload {
  sid: string;
  leadId: string;
  registrationId: string; // Latest request ID
  allowedSlugs: string[];
  grants: DemoSessionGrantRef[];
  iat: number;
  exp: number;
}

function resolveDemoSigningSecret(): string {
  if (process.env.DEMO_SESSION_SECRET && process.env.DEMO_SESSION_SECRET.trim().length >= 16) {
    return process.env.DEMO_SESSION_SECRET.trim();
  }
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return `${process.env.SESSION_SECRET.trim()}:demo-gate`;
  }
  // Deterministic cross-instance fallback derived from deployment env secrets so serverless instances
  // verify the same signed cookies consistently even when DEMO_SESSION_SECRET is not explicitly set.
  const seedMaterial =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.NEON_DATABASE_URL?.trim() ||
    process.env.ADMIN_PASSWORD_HASH?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    'smart-tech-digital-indonesia-private-demo-gate-v1';
  return crypto
    .createHmac('sha256', 'smarttech:demo-session-signing-key:v1')
    .update(seedMaterial, 'utf8')
    .digest('hex');
}

const DEMO_SIGNING_SECRET = resolveDemoSigningSecret();

export const DEMO_SESSION_COOKIE_NAME = 'st_demo_access';
export const DEMO_ACCESS_DURATION_HOURS = 168; // 7 × 24 hours (Request Demo approval path)
export const DEMO_SESSION_TTL_MS = DEMO_ACCESS_DURATION_HOURS * 60 * 60 * 1000;
export const QUICK_DEMO_ACCESS_DURATION_HOURS = 3; // Max 3 hours (180 minutes) global Owner Presentation Code validity from creation
export const QUICK_DEMO_SESSION_TTL_MS = QUICK_DEMO_ACCESS_DURATION_HOURS * 60 * 60 * 1000;
// Unactivated codes do NOT expire merely from waiting to be redeemed unless Admin explicitly sets a deadline (> 0).
export const DEMO_CODE_EXPIRATION_HOURS_DEFAULT = 0;
export const DEMO_CODE_EXPIRATION_MS_DEFAULT = 0;
export const DEMO_EXPIRING_SOON_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
// Cookie max-age persists across browser close/reopen without resetting the server timer,
// and lets the server distinguish an expired signed session (prompting Request Demo) from a brand-new visitor.
// Authoritative expiration is ALWAYS strictly enforced on the backend via signed token exp + DB expiresAt.
const COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60;

// Unambiguous Crockford-style 32-character alphabet (excludes 0/O/1/I/L for error-free mobile typing)
const ACCESS_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const revokedSessionIds = new Set<string>();

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Normalizes a user-typed or pasted access code by removing zero-width characters,
 * trimming whitespace, converting to uppercase, handling Unicode dashes/copy-paste noise,
 * and formatting into canonical `ST-XXXX-XXXX-XXXX`.
 */
export function normalizeAccessCodeInput(raw: string): string {
  const withoutInvisible = String(raw || '')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .trim()
    .toUpperCase();
  if (!withoutInvisible) return '';

  // If user pasted a WhatsApp snippet containing the code, extract the canonical ST-XXXX-XXXX-XXXX pattern
  const embeddedMatch = withoutInvisible.match(
    /\bST[\s\-–—−_]*([A-Z0-9]{4})[\s\-–—−_]*([A-Z0-9]{4})[\s\-–—−_]*([A-Z0-9]{4})\b/
  );
  if (embeddedMatch) {
    return `ST-${embeddedMatch[1]}-${embeddedMatch[2]}-${embeddedMatch[3]}`;
  }

  const cleaned = withoutInvisible.replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('ST') && cleaned.length === 14) {
    return `ST-${cleaned.slice(2, 6)}-${cleaned.slice(6, 10)}-${cleaned.slice(10, 14)}`;
  }
  // Support customers who accidentally omitted the leading "ST-" prefix when copying the 12-char body
  if (!cleaned.startsWith('ST') && cleaned.length === 12) {
    return `ST-${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}`;
  }
  if (cleaned.startsWith('ST') && cleaned.length === 10) {
    return `ST-${cleaned.slice(2, 6)}-${cleaned.slice(6, 10)}`;
  }
  return cleaned;
}

/**
 * Generates a cryptographically secure random demo access code on the backend.
 * Format: ST-XXXX-XXXX-XXXX (12 chars from 31-char unambiguous alphabet ≈ 59.5 bits CSPRNG entropy).
 * Never predictable, never uses Math.random().
 */
export function generateSecureDemoAccessCode(): {
  plaintextCode: string;
  codeSalt: string;
  codeHash: string;
} {
  const chars: string[] = [];
  for (let i = 0; i < 12; i++) {
    const idx = crypto.randomInt(0, ACCESS_CODE_ALPHABET.length);
    chars.push(ACCESS_CODE_ALPHABET[idx]);
  }
  const plaintextCode = `ST-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
  const codeSalt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashDemoAccessCode(plaintextCode, codeSalt);
  return { plaintextCode, codeSalt, codeHash };
}

/**
 * Computes a salted SHA-256 hash of a normalized demo access code.
 * Plaintext codes are NEVER persisted in PostgreSQL or JSON stores.
 */
export function hashDemoAccessCode(plaintextCode: string, salt: string): string {
  const canonical = normalizeAccessCodeInput(plaintextCode);
  return crypto
    .createHash('sha256')
    .update(`st-demo-code:${salt}:${canonical}`, 'utf8')
    .digest('hex');
}

/**
 * Constant-time verification of a candidate code against a stored salt + hash.
 */
export function verifyDemoAccessCodeHash(
  candidateCode: string,
  salt: string,
  storedHash: string
): boolean {
  if (!candidateCode || !salt || !storedHash) return false;
  const computed = hashDemoAccessCode(candidateCode, salt);
  return safeEqual(computed, storedHash);
}

/**
 * Builds the official Smart Tech Digital Indonesia WhatsApp approval & access code message template.
 */
export function buildWhatsAppAccessCodeTemplate(params: {
  fullName: string;
  demoName: string;
  accessCode: string;
  demoUrl: string;
}): string {
  const fullName = String(params.fullName || '').trim();
  const demoName = String(params.demoName || '').trim();
  const accessCode = String(params.accessCode || '').trim();
  const rawDemoUrl = String(params.demoUrl || '').trim();
  if (!fullName) {
    throw new Error('Nama customer wajib diisi untuk membuat template WhatsApp.');
  }
  if (!demoName || demoName === '-' || demoName.toLowerCase() === 'unknown') {
    throw new Error('Kategori demo tidak valid atau kosong — template WhatsApp dibatalkan untuk mencegah salah kategori.');
  }
  const urlCheck = validateDemoProductAccessUrl(rawDemoUrl);
  if (!urlCheck.valid) {
    throw new Error(
      urlCheck.error ||
        'URL demo produk belum dikonfigurasi di database — template WhatsApp dibatalkan agar tidak mengirim tautan yang salah.'
    );
  }
  const verifiedDemoUrl = urlCheck.url;
  return `Halo ${fullName},

Pengajuan akses demo Anda untuk produk *${demoName}* telah disetujui oleh Smart Tech Digital Indonesia.

Berikut kode akses khusus Anda:

${accessCode}

Silakan buka link demo berikut:
${verifiedDemoUrl}

Masukkan kode tersebut pada halaman akses untuk mulai menggunakan demo.

Masa penggunaan demo adalah maksimal 7 × 24 jam sejak kode berhasil diaktifkan.

Terima kasih.

*Smart Tech Digital Indonesia*`;
}

export function buildWhatsAppDeepLink(rawPhone: string, message: string): string {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  if (digits.length < 8 || digits.length > 15) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Verifies same-origin CSRF protection for cookie-authenticated POST endpoints.
 * Permits same-origin requests, requests with X-Requested-With header, or non-browser test clients without Origin.
 */
export function verifySameOriginCsrf(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') {
    return true;
  }
  const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!forwardedHost) return true;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.host.toLowerCase() === forwardedHost) {
      return true;
    }
    // Allow explicit AJAX custom header as secondary CSRF defense when behind proxies
    const xrw = String(req.headers['x-requested-with'] || '').trim();
    if (xrw.length > 0) return true;
    return false;
  } catch {
    return false;
  }
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', DEMO_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function issueDemoAccessSession(params: {
  leadId: string;
  registrationId: string;
  demoSlug: string;
  existingToken?: string | null;
  expiresAtMs?: number;
  sessionId?: string;
  accessPath?: 'GENERATED' | 'REQUEST_APPROVED';
  nowMs?: number;
}): { token: string; session: DemoAccessSessionPayload } {
  const now = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const effectiveSlug = String(params.demoSlug || '').trim();
  if (!effectiveSlug || effectiveSlug === '*') {
    throw new Error('Wildcard demo sessions are strictly forbidden; a specific demo slug is required.');
  }

  const grantExpiresAtMs =
    params.accessPath === 'GENERATED'
      ? typeof params.expiresAtMs === 'number' && Number.isFinite(params.expiresAtMs) && params.expiresAtMs > now
        ? Math.min(params.expiresAtMs, now + DEMO_SESSION_TTL_MS)
        : now + QUICK_DEMO_SESSION_TTL_MS
      : typeof params.expiresAtMs === 'number' && Number.isFinite(params.expiresAtMs) && params.expiresAtMs > now
        ? params.expiresAtMs
        : now + DEMO_SESSION_TTL_MS;

  // Preserve previously granted specific-category demo request refs ONLY for the exact same customer tenant (leadId)
  // Never carry over legacy wildcard ('*') grants or expired/revoked category grants.
  const existing = params.existingToken ? verifyDemoAccessToken(params.existingToken, now) : null;
  const grantMap = new Map<
    string,
    {
      requestId: string;
      sessionId?: string;
      accessPath?: 'GENERATED' | 'REQUEST_APPROVED';
      expiresAtMs?: number;
    }
  >();
  if (existing && existing.leadId === params.leadId && Array.isArray(existing.grants)) {
    for (const g of existing.grants) {
      if (!g.demoSlug || g.demoSlug === '*') continue;
      if (g.sessionId && isDemoSessionRevoked(g.sessionId)) continue;
      if (typeof g.expiresAtMs === 'number' && now >= g.expiresAtMs) continue;
      grantMap.set(g.demoSlug, {
        requestId: g.requestId,
        sessionId: g.sessionId,
        accessPath: g.accessPath,
        expiresAtMs: g.expiresAtMs,
      });
    }
  }
  const activeSid = params.sessionId || crypto.randomBytes(16).toString('hex');
  grantMap.set(effectiveSlug, {
    requestId: params.registrationId,
    sessionId: activeSid,
    accessPath: params.accessPath,
    expiresAtMs: grantExpiresAtMs,
  });

  const grants: DemoSessionGrantRef[] = Array.from(grantMap.entries()).map(
    ([demoSlug, ref]) => ({
      demoSlug,
      requestId: ref.requestId,
      sessionId: ref.sessionId,
      accessPath: ref.accessPath,
      ...(typeof ref.expiresAtMs === 'number' ? { expiresAtMs: ref.expiresAtMs } : {}),
    })
  );
  const allowedSlugs = Array.from(grantMap.keys());

  // For sessions holding ONLY quick-demo grants, strictly cap signed token exp to the max grant expiration
  // (never exceeding the original 6-hour code expiry). For Request Demo (7-day) grants that admins may extend
  // later, keep a 30-day signed envelope while DB expiresAt strictly governs validity.
  const hasRequestApprovedGrant = grants.some((g) => g.accessPath !== 'GENERATED');
  const maxGrantExp = grants.reduce(
    (max, g) => (typeof g.expiresAtMs === 'number' ? Math.max(max, g.expiresAtMs) : max),
    grantExpiresAtMs
  );
  const tokenExp = hasRequestApprovedGrant
    ? Math.max(maxGrantExp, now + 30 * 24 * 60 * 60 * 1000)
    : maxGrantExp;

  const payload: DemoAccessSessionPayload = {
    sid: activeSid,
    leadId: params.leadId,
    registrationId: params.registrationId,
    allowedSlugs,
    grants,
    iat: now,
    exp: tokenExp,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded);
  return { token: `${encoded}.${sig}`, session: payload };
}

export function verifyDemoAccessTokenWithStatus(
  token: string | null | undefined,
  nowMs = Date.now()
): {
  status: 'valid' | 'expired' | 'invalid';
  payload: DemoAccessSessionPayload | null;
} {
  if (!token || typeof token !== 'string') {
    return { status: 'invalid', payload: null };
  }
  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 2) {
    return { status: 'invalid', payload: null };
  }

  const [encoded, sig] = parts;
  if (!encoded || !sig) {
    return { status: 'invalid', payload: null };
  }

  const expectedSig = signPayload(encoded);
  if (!safeEqual(sig, expectedSig)) {
    return { status: 'invalid', payload: null };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as DemoAccessSessionPayload;

    if (
      !parsed ||
      typeof parsed.sid !== 'string' ||
      typeof parsed.leadId !== 'string' ||
      !Array.isArray(parsed.allowedSlugs) ||
      typeof parsed.exp !== 'number'
    ) {
      return { status: 'invalid', payload: null };
    }

    if (!Array.isArray(parsed.grants)) {
      parsed.grants = parsed.allowedSlugs
        .filter((demoSlug) => Boolean(demoSlug) && demoSlug !== '*')
        .map((demoSlug) => ({
          demoSlug,
          requestId: parsed.registrationId,
        }));
    } else {
      // Security: strip any legacy wildcard ('*') grants so old cookies can never bypass per-category redemption
      parsed.grants = parsed.grants.filter((g) => Boolean(g?.demoSlug) && g.demoSlug !== '*');
    }
    parsed.allowedSlugs = parsed.allowedSlugs.filter((s) => Boolean(s) && s !== '*');

    if (nowMs >= parsed.exp) {
      return { status: 'expired', payload: parsed };
    }

    return { status: 'valid', payload: parsed };
  } catch {
    return { status: 'invalid', payload: null };
  }
}

export function verifyDemoAccessToken(
  token: string | null | undefined,
  nowMs = Date.now()
): DemoAccessSessionPayload | null {
  const result = verifyDemoAccessTokenWithStatus(token, nowMs);
  return result.status === 'valid' ? result.payload : null;
}

export function hasDemoSlugAccess(
  session: DemoAccessSessionPayload | null,
  canonicalSlug: string
): boolean {
  if (!session || !canonicalSlug || canonicalSlug === '*') return false;
  return (
    session.allowedSlugs.includes(canonicalSlug) &&
    session.grants.some((g) => g.demoSlug === canonicalSlug)
  );
}

export function getGrantRefForSlug(
  session: DemoAccessSessionPayload | null,
  canonicalSlug: string
): DemoSessionGrantRef | null {
  if (!session || !canonicalSlug || canonicalSlug === '*') return null;
  return session.grants.find((g) => g.demoSlug === canonicalSlug) || null;
}

export function parseCookies(req: Request): Record<string, string> {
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

export function extractDemoAccessToken(req: Request): string | null {
  const headerToken = req.headers['x-demo-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookies = parseCookies(req);
  if (cookies[DEMO_SESSION_COOKIE_NAME]) {
    return cookies[DEMO_SESSION_COOKIE_NAME];
  }
  return null;
}

export function setDemoAccessCookie(req: Request, res: Response, token: string): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').toLowerCase();
  const isHttps = proto.includes('https') || req.secure;
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  const isCrossSiteEmbed = fetchSite === 'cross-site';

  if (isHttps) {
    if (isCrossSiteEmbed) {
      res.append(
        'Set-Cookie',
        `${DEMO_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${COOKIE_MAX_AGE_SEC}; HttpOnly; Secure; SameSite=None; Partitioned`
      );
    } else {
      res.append(
        'Set-Cookie',
        `${DEMO_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${COOKIE_MAX_AGE_SEC}; HttpOnly; Secure; SameSite=Lax`
      );
    }
  } else {
    res.append(
      'Set-Cookie',
      `${DEMO_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${COOKIE_MAX_AGE_SEC}; HttpOnly; SameSite=Lax`
    );
  }
}

export function clearDemoAccessCookie(req: Request, res: Response): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').toLowerCase();
  const isHttps = proto.includes('https') || req.secure;
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  const isCrossSiteEmbed = fetchSite === 'cross-site';

  if (isHttps) {
    if (isCrossSiteEmbed) {
      res.append(
        'Set-Cookie',
        `${DEMO_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned`
      );
    } else {
      res.append(
        'Set-Cookie',
        `${DEMO_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax`
      );
    }
  } else {
    res.append(
      'Set-Cookie',
      `${DEMO_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax`
    );
  }
}

export function revokeDemoSession(sid: string): void {
  revokedSessionIds.add(sid);
}

export function isDemoSessionRevoked(sid?: string | null): boolean {
  return Boolean(sid && revokedSessionIds.has(sid));
}

export function formatJakartaDateTime(isoUtc: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(isoUtc)) + ' WIB';
  } catch {
    return isoUtc;
  }
}
