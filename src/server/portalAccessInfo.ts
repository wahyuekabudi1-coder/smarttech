import crypto from 'node:crypto';
import type { Request } from 'express';
import { pool } from './db.ts';
import { adminStore, type StoredAdminCredential } from './adminStore.ts';
import { getAdminAuthStatus } from './adminAuth.ts';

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
  const randomPart = crypto.randomBytes(6).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'X');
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
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  const username = (
    authStatus.adminEmailHint ||
    process.env.ADMIN_EMAIL ||
    'admin@smarttech.id'
  )
    .trim()
    .toLowerCase();

  if (envPass) {
    return {
      enabled: true,
      portal: 'admin',
      portalLabel: 'Portal Admin Smart Tech',
      portalPath,
      portalUrl,
      environmentMode: envMode,
      username,
      passwordAvailable: true,
      password: envPass,
      passwordSource: 'env',
      canGenerateTemp: false,
      notice:
        'Akses sementara pengujian Portal Admin (dikelola melalui konfigurasi server). Jangan bagikan ke pihak eksternal.',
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
    notice: authStatus.needsSetup
      ? 'Akun admin belum diaktivasi. Anda dapat membuat password sendiri pada form aktivasi atau klik "Generate Password Sementara" untuk pengujian cepat.'
      : 'Password tersimpan dalam bentuk hash aman di database sehingga tidak dapat ditampilkan ulang. Gunakan "Generate Password Sementara" untuk membuat password uji baru yang tersimpan terenkripsi.',
  };
}

export async function generateTemporaryAdminPassword(req: Request): Promise<{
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

  if ((process.env.ADMIN_PASSWORD || '').trim()) {
    return {
      success: false,
      error: 'Password admin saat ini dikunci oleh environment variable ADMIN_PASSWORD pada server.',
    };
  }

  const authStatus = await getAdminAuthStatus();
  const email = (
    authStatus.adminEmailHint ||
    process.env.ADMIN_EMAIL ||
    'admin@smarttech.id'
  )
    .trim()
    .toLowerCase();
  const tempPassword = generateReadableStrongPassword('STAdm');
  const { salt, hash } = hashSecret(tempPassword);

  const cred: StoredAdminCredential = {
    email,
    name: 'Administrator Smart Tech',
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };

  // Persist ONLY scrypt hash + salt (never plaintext!)
  adminStore.setAdminCredential(cred);
  if (pool) {
    try {
      await pool.query(
        'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
        ['admin_auth_cred', JSON.stringify(cred)]
      );
    } catch (err: any) {
      console.error('[PortalAccessInfo] Failed saving admin hash to PostgreSQL:', err.message);
    }
  }

  adminStore.logActivity(
    email,
    'Auth',
    'Generate Password Sementara Admin',
    'Password sementara pengujian Portal Admin dibuat dan disimpan dalam bentuk hash aman (scrypt).'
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
      notice:
        'Password sementara baru telah dibuat dan disimpan sebagai hash aman di server. Salin sekarang untuk login pengujian Portal Admin.',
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
