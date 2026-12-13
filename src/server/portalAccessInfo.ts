import crypto from 'node:crypto';
import type { Request } from 'express';
import { pool } from './db.ts';
import { adminStore, type StoredAdminCredential } from './adminStore.ts';
import {
  consumeRecoveryTokenIfAuthorized,
  ensureAdminAuthReady,
  extractAdminSessionToken,
  getAdminAuthStatus,
  revokeAllAdminSessions,
  saveClaimedCredential,
  verifyAdminSessionToken,
} from './adminAuth.ts';

/**
 * Controlled Temporary Portal Access Information & Hashed Test Account Manager
 *
 * Security Guarantees:
 * - Zero hardcoded passwords in frontend source code, HTML, or public bundles.
 * - Passwords for authentication are NEVER stored in plaintext in database/JSON store
 *   (strictly scrypt 64-byte hash + unique random 16-byte salt).
 * - Disabled by default in production (`NODE_ENV === 'production'`) unless explicitly
 *   enabled via `ENABLE_PORTAL_DEMO_ACCESS=true` or Admin System Settings toggle.
 * - Separate endpoints and separate accounts for Admin Portal vs Client Portal.
 * - Never exposes other users' passwords or returns all credentials from one endpoint.
 */

export interface PortalAccessInfoResponse {
  enabled: boolean;
  portal: 'admin' | 'client';
  portalLabel: string;
  portalPath: string;
  portalUrl: string;
  environmentMode: 'development' | 'staging' | 'production' | 'test';
  username?: string;
  passwordAvailable: boolean;
  password?: string;
  passwordSource?: 'env' | 'temporary_generated' | 'unavailable';
  canGenerateTemp: boolean;
  envPasswordLocked?: boolean;
  recoveryConfigured?: boolean;
  requiresRecoveryAuth?: boolean;
  notice: string;
}

function hashSecret(secret: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateReadableStrongPassword(prefix: string): string {
  const randomPart = crypto.randomBytes(8).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'X');
  const num = crypto.randomInt(100, 999);
  return `${prefix}#${randomPart}${num}`;
}

export function getEnvironmentMode(): 'development' | 'staging' | 'production' | 'test' {
  const raw = (process.env.APP_ENV || process.env.NODE_ENV || 'development').trim().toLowerCase();
  if (raw === 'production') return 'production';
  if (raw === 'staging') return 'staging';
  if (raw === 'test') return 'test';
  return 'development';
}

export function isPortalDemoAccessEnabled(): boolean {
  const envFlag = (process.env.ENABLE_PORTAL_DEMO_ACCESS || '').trim().toLowerCase();
  if (envFlag === 'false' || envFlag === '0' || envFlag === 'off') {
    return false;
  }

  const settings = adminStore.getSettings() as { enablePortalDemoAccess?: boolean } | undefined;
  const adminExplicitlyEnabled = settings?.enablePortalDemoAccess === true;
  const envMode = getEnvironmentMode();

  if (envMode === 'production') {
    // Strictly disabled by default in production unless explicitly enabled via env or admin setting
    return envFlag === 'true' || envFlag === '1' || adminExplicitlyEnabled;
  }

  // Enabled in development / staging / test unless explicitly disabled
  return true;
}

export function resolveRequestOrigin(req: Request): string {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim();
  return host ? `${proto}://${host}` : '';
}

function getDesignatedClientTestEmail(): string {
  const envEmail = (process.env.CLIENT_DEMO_EMAIL || '').trim().toLowerCase();
  if (envEmail) return envEmail;
  const primaryClient = adminStore.getAllClients()[0];
  return (primaryClient?.email || 'budi@nusantaragroup.id').trim().toLowerCase();
}

export async function loadClientTestCredential(): Promise<StoredAdminCredential | null> {
  if (pool) {
    try {
      const res = await pool.query('SELECT value FROM app_state WHERE key = $1', ['client_portal_test_cred']);
      if (res.rows.length > 0 && res.rows[0].value?.hash) {
        return res.rows[0].value as StoredAdminCredential;
      }
    } catch {
      // Fallback to local store
    }
  }
  return adminStore.getClientTestCredential();
}

export async function saveClientTestCredential(cred: StoredAdminCredential): Promise<void> {
  adminStore.setClientTestCredential(cred);
  if (pool) {
    try {
      await pool.query(
        'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
        ['client_portal_test_cred', JSON.stringify(cred)]
      );
    } catch (err: any) {
      console.error('[PortalAccessInfo] Failed saving hashed client test credential:', err.message);
    }
  }
}

export async function verifyClientPortalEmailPassword(
  email: string,
  password: string
): Promise<{
  success: boolean;
  client?: ReturnType<typeof adminStore.getAllClients>[number];
  error?: string;
}> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { success: false, error: 'Email dan password portal klien wajib diisi.' };
  }

  // 1. Check server-side environment configured test client credentials first
  const envPass = (process.env.CLIENT_DEMO_PASSWORD || '').trim();
  const designatedEmail = getDesignatedClientTestEmail();
  if (envPass && safeEqual(cleanEmail, designatedEmail) && safeEqual(password, envPass)) {
    const client =
      adminStore.getAllClients().find((c) => c.email.trim().toLowerCase() === cleanEmail) ||
      adminStore.getAllClients()[0];
    if (client) return { success: true, client };
  }

  // 2. Check hashed credential stored for client portal test account (scrypt)
  const stored = await loadClientTestCredential();
  if (stored && safeEqual(cleanEmail, stored.email.toLowerCase())) {
    const { hash } = hashSecret(password, stored.salt);
    if (safeEqual(hash, stored.hash)) {
      const client =
        adminStore.getAllClients().find((c) => c.email.trim().toLowerCase() === cleanEmail) ||
        adminStore.getAllClients()[0];
      if (client) return { success: true, client };
    }
  }

  return {
    success: false,
    error: 'Email atau password Portal Client tidak valid.',
  };
}

export async function getAdminPortalAccessInfo(req: Request): Promise<PortalAccessInfoResponse> {
  const origin = resolveRequestOrigin(req);
  const portalPath = '/admin/dashboard';
  const portalUrl = origin ? `${origin}${portalPath}` : portalPath;
  const envMode = getEnvironmentMode();

  if (!isPortalDemoAccessEnabled()) {
    return {
      enabled: false,
      portal: 'admin',
      portalLabel: 'Portal Admin Smart Tech',
      portalPath,
      portalUrl,
      environmentMode: envMode,
      passwordAvailable: false,
      passwordSource: 'unavailable',
      canGenerateTemp: false,
      notice:
        'Fitur informasi akses sementara dinonaktifkan pada lingkungan ini demi keamanan. Hubungi administrator sistem untuk kredensial resmi.',
    };
  }

  const authStatus = await getAdminAuthStatus();
  const username = authStatus.adminEmailHint;

  if (authStatus.envPasswordLocked) {
    return {
      enabled: true,
      portal: 'admin',
      portalLabel: 'Portal Admin Smart Tech',
      portalPath,
      portalUrl,
      environmentMode: envMode,
      username,
      passwordAvailable: false,
      passwordSource: 'env',
      canGenerateTemp: false,
      envPasswordLocked: true,
      recoveryConfigured: authStatus.recoveryConfigured,
      requiresRecoveryAuth: false,
      notice:
        'Password admin saat ini dikelola melalui environment variable ADMIN_PASSWORD pada server deployment (misalnya Vercel Environment Variables). Perbarui ADMIN_PASSWORD melalui konfigurasi server.',
    };
  }

  return {
    enabled: true,
    portal: 'admin',
    portalLabel: 'Portal Admin Smart Tech',
    portalPath,
    portalUrl,
    environmentMode: envMode,
    username,
    passwordAvailable: false,
    passwordSource: 'unavailable',
    canGenerateTemp: true,
    envPasswordLocked: false,
    recoveryConfigured: authStatus.recoveryConfigured,
    requiresRecoveryAuth: true,
    notice:
      'Password belum tersedia. Buat password sementara melalui proses pemulihan yang aman.',
  };
}

export async function generateTemporaryAdminPassword(req: Request): Promise<{
  success: boolean;
  statusCode?: number;
  code?: string;
  error?: string;
  data?: PortalAccessInfoResponse;
}> {
  await ensureAdminAuthReady();

  if (!isPortalDemoAccessEnabled()) {
    return {
      success: false,
      statusCode: 403,
      error: 'Fitur generate password sementara dinonaktifkan di lingkungan production.',
    };
  }

  if ((process.env.ADMIN_PASSWORD || '').trim()) {
    return {
      success: false,
      statusCode: 409,
      code: 'ENV_PASSWORD_LOCKED',
      error:
        'Password admin saat ini dikunci oleh environment variable ADMIN_PASSWORD pada server. Perbarui ADMIN_PASSWORD melalui konfigurasi server deployment.',
    };
  }

  // Strictly require EITHER an active authenticated admin session OR a valid ADMIN_RECOVERY_TOKEN
  const { token: sessionToken } = extractAdminSessionToken(req);
  const sessionCheck = sessionToken ? await verifyAdminSessionToken(sessionToken) : null;
  const activeAdminSession = sessionCheck?.valid ? sessionCheck.session : null;
  const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode : '';

  let markRecoveryConsumed: (() => Promise<void>) | null = null;
  if (!activeAdminSession) {
    if (!recoveryCode.trim()) {
      return {
        success: false,
        statusCode: 401,
        code: 'RECOVERY_AUTH_REQUIRED',
        error: 'Otorisasi recovery code yang valid diperlukan untuk membuat password sementara admin.',
      };
    }
    const recoveryAuth = await consumeRecoveryTokenIfAuthorized(recoveryCode);
    if (!recoveryAuth.valid) {
      return {
        success: false,
        statusCode: recoveryAuth.statusCode || 401,
        code: recoveryAuth.code,
        error: recoveryAuth.error || 'Recovery code tidak valid.',
      };
    }
    markRecoveryConsumed = recoveryAuth.markConsumed;
  }

  const authStatus = await getAdminAuthStatus();
  const existingCred = adminStore.getAdminCredential();
  const email = authStatus.adminEmailHint;
  const tempPassword = generateReadableStrongPassword('STAdm');
  const { salt, hash } = hashSecret(tempPassword);
  const nowIso = new Date().toISOString();
  const nextVersion = adminStore.bumpAdminCredentialVersion();

  const cred: StoredAdminCredential = {
    email,
    name: existingCred?.name || 'Administrator Smart Tech',
    salt,
    hash,
    createdAt: existingCred?.createdAt || nowIso,
    credentialVersion: nextVersion,
    passwordUpdatedAt: nowIso,
  };

  // Persist ONLY scrypt hash + salt (never plaintext!)
  await saveClaimedCredential(cred);
  if (markRecoveryConsumed) {
    await markRecoveryConsumed();
  }
  await revokeAllAdminSessions('temp_password_generated');

  adminStore.logActivity(
    email,
    'Auth',
    'Generate Password Sementara Admin',
    'Password sementara Portal Admin dibuat melalui otorisasi pemulihan yang sah, disimpan sebagai scrypt hash, dan sesi sebelumnya dicabut.'
  );

  const origin = resolveRequestOrigin(req);
  const portalPath = '/admin/dashboard';
  return {
    success: true,
    data: {
      enabled: true,
      portal: 'admin',
      portalLabel: 'Portal Admin Smart Tech',
      portalPath,
      portalUrl: origin ? `${origin}${portalPath}` : portalPath,
      environmentMode: getEnvironmentMode(),
      username: email,
      passwordAvailable: true,
      password: tempPassword,
      passwordSource: 'temporary_generated',
      canGenerateTemp: true,
      envPasswordLocked: false,
      recoveryConfigured: authStatus.recoveryConfigured,
      requiresRecoveryAuth: true,
      notice:
        'Password sementara baru telah dibuat dan disimpan sebagai hash aman di server. Salin sekarang sebelum kembali ke halaman login.',
    },
  };
}

export async function getClientPortalAccessInfo(req: Request): Promise<PortalAccessInfoResponse> {
  const origin = resolveRequestOrigin(req);
  const portalPath = '/portal';
  const portalUrl = origin ? `${origin}${portalPath}` : portalPath;
  const envMode = getEnvironmentMode();

  if (!isPortalDemoAccessEnabled()) {
    return {
      enabled: false,
      portal: 'client',
      portalLabel: 'Portal Client Smart Tech',
      portalPath,
      portalUrl,
      environmentMode: envMode,
      passwordAvailable: false,
      passwordSource: 'unavailable',
      canGenerateTemp: false,
      notice:
        'Fitur informasi akses sementara dinonaktifkan pada lingkungan ini demi keamanan. Gunakan kredensial resmi dari Project Manager Smart Tech.',
    };
  }

  const username = getDesignatedClientTestEmail();
  const envPass = (process.env.CLIENT_DEMO_PASSWORD || '').trim();

  if (envPass) {
    return {
      enabled: true,
      portal: 'client',
      portalLabel: 'Portal Client Smart Tech',
      portalPath,
      portalUrl,
      environmentMode: envMode,
      username,
      passwordAvailable: true,
      password: envPass,
      passwordSource: 'env',
      canGenerateTemp: false,
      notice:
        'Akun pengujian khusus Portal Client (terpisah dari Portal Admin). Dikelola melalui konfigurasi server.',
    };
  }

  return {
    enabled: true,
    portal: 'client',
    portalLabel: 'Portal Client Smart Tech',
    portalPath,
    portalUrl,
    environmentMode: envMode,
    username,
    passwordAvailable: false,
    passwordSource: 'unavailable',
    canGenerateTemp: true,
    notice:
      'Password akun pengujian Portal Client disimpan dalam bentuk hash aman. Klik "Generate Password Sementara" untuk membuat password uji sementara khusus Portal Client.',
  };
}

export async function generateTemporaryClientPassword(req: Request): Promise<{
  success: boolean;
  error?: string;
  data?: PortalAccessInfoResponse;
}> {
  if (!isPortalDemoAccessEnabled()) {
    return {
      success: false,
      error: 'Fitur generate password sementara dinonaktifkan di lingkungan production.',
    };
  }

  if ((process.env.CLIENT_DEMO_PASSWORD || '').trim()) {
    return {
      success: false,
      error: 'Password pengujian klien dikunci oleh environment variable CLIENT_DEMO_PASSWORD pada server.',
    };
  }

  const email = getDesignatedClientTestEmail();
  const primaryClient =
    adminStore.getAllClients().find((c) => c.email.trim().toLowerCase() === email) ||
    adminStore.getAllClients()[0];
  const tempPassword = generateReadableStrongPassword('STCli');
  const { salt, hash } = hashSecret(tempPassword);

  const cred: StoredAdminCredential = {
    email,
    name: primaryClient?.name || 'Klien Pengujian Smart Tech',
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };

  await saveClientTestCredential(cred);
  adminStore.logActivity(
    email,
    'Portal',
    'Generate Password Sementara Client Portal',
    'Password sementara pengujian Portal Client dibuat dan disimpan dalam bentuk hash aman (scrypt).'
  );

  const origin = resolveRequestOrigin(req);
  const portalPath = '/portal';
  return {
    success: true,
    data: {
      enabled: true,
      portal: 'client',
      portalLabel: 'Portal Client Smart Tech',
      portalPath,
      portalUrl: origin ? `${origin}${portalPath}` : portalPath,
      environmentMode: getEnvironmentMode(),
      username: email,
      passwordAvailable: true,
      password: tempPassword,
      passwordSource: 'temporary_generated',
      canGenerateTemp: true,
      notice:
        'Password sementara akun pengujian Portal Client telah dibuat dan disimpan sebagai hash aman. Akun ini terpisah sepenuhnya dari Portal Admin.',
    },
  };
}
