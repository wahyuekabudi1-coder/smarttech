// Cookie-only Admin client session helper.
// Authentication relies exclusively on the server-issued HttpOnly cookie (`st_admin_session`);
// zero session tokens are ever stored in browser JS memory or storage.

import type { PermissionKey, StaffRole } from '../types';
import { clearAllAdminCache } from './adminDataCache';

export interface AdminUserInfo {
  userId?: string;
  email: string;
  name: string;
  role: StaffRole | 'admin';
  permissions?: PermissionKey[];
}

export function normalizeAdminRole(raw?: string | null): StaffRole {
  const clean = (raw || '').trim().toUpperCase();
  if (!clean || clean === 'ADMIN') return 'ADMIN';
  if (clean === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (clean === 'SALES') return 'SALES';
  if (clean === 'MARKETING') return 'MARKETING';
  if (clean === 'PROJECT_MANAGER') return 'PROJECT_MANAGER';
  if (clean === 'DEVELOPER') return 'DEVELOPER';
  if (clean === 'SUPPORT') return 'SUPPORT';
  if (clean === 'FINANCE') return 'FINANCE';
  return 'ADMIN';
}

export function isSuperAdminUser(user?: AdminUserInfo | null): boolean {
  if (!user) return false;
  return normalizeAdminRole(user.role) === 'SUPER_ADMIN';
}

export function isMarketingUser(user?: AdminUserInfo | null): boolean {
  if (!user) return false;
  return normalizeAdminRole(user.role) === 'MARKETING';
}

export function hasAdminPermission(
  user: AdminUserInfo | null | undefined,
  permission: PermissionKey
): boolean {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes(permission);
  }
  // Legacy fallback if permissions omitted for legacy 'admin' token
  return user.role === 'admin' && permission !== 'users_roles.manage';
}

export interface AdminUnauthorizedEvent {
  code: string;
  message?: string;
}

export interface AdminSessionCheckResult {
  status: 'authenticated' | 'unauthenticated' | 'error';
  user?: AdminUserInfo;
  code?: string;
  message?: string;
}

export const ADMIN_AUTH_TERMINAL_CODES = new Set<string>([
  'ADMIN_AUTH_REQUIRED',
  'ADMIN_SESSION_INVALID',
  'ADMIN_SESSION_EXPIRED',
  'ADMIN_SESSION_REVOKED',
]);

let currentAdminUser: AdminUserInfo | null = null;
let unauthorizedDispatched = false;
let inFlightSessionCheck: Promise<AdminSessionCheckResult> | null = null;
const unauthorizedListeners = new Set<(event: AdminUnauthorizedEvent) => void>();

export function setAdminUser(user: AdminUserInfo): void {
  currentAdminUser = user;
  unauthorizedDispatched = false;
}

export function clearAdminSession(): void {
  currentAdminUser = null;
  clearAllAdminCache();
}

export function getAdminUser(): AdminUserInfo | null {
  return currentAdminUser;
}

export function onAdminUnauthorized(listener: (event: AdminUnauthorizedEvent) => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(event: AdminUnauthorizedEvent): void {
  if (unauthorizedDispatched) {
    return;
  }
  unauthorizedDispatched = true;
  clearAdminSession();
  unauthorizedListeners.forEach((fn) => {
    try {
      fn(event);
    } catch {
      // ignore listener errors
    }
  });
}

export async function checkAdminSessionStatus(): Promise<AdminSessionCheckResult> {
  if (inFlightSessionCheck) {
    return inFlightSessionCheck;
  }

  inFlightSessionCheck = (async (): Promise<AdminSessionCheckResult> => {
    try {
      const res = await fetch('/api/admin/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'SmartTechAdminClient',
        },
      });

      const payload = await res.json().catch(() => null);
      const code = typeof payload?.code === 'string' ? payload.code : '';

      if (res.ok && payload?.success && payload?.user) {
        setAdminUser(payload.user as AdminUserInfo);
        return {
          status: 'authenticated',
          user: payload.user as AdminUserInfo,
        };
      }

      if (res.status === 401 && (!code || ADMIN_AUTH_TERMINAL_CODES.has(code))) {
        clearAdminSession();
        return {
          status: 'unauthenticated',
          code: code || 'ADMIN_AUTH_REQUIRED',
          message: payload?.error || 'Sesi admin belum aktif atau telah berakhir.',
        };
      }

      return {
        status: 'error',
        code: code || `HTTP_${res.status}`,
        message:
          payload?.error ||
          'Server sementara tidak dapat memverifikasi sesi admin. Silakan coba lagi.',
      };
    } catch {
      return {
        status: 'error',
        code: 'NETWORK_ERROR',
        message: 'Koneksi ke server terputus saat memeriksa sesi admin.',
      };
    } finally {
      inFlightSessionCheck = null;
    }
  })();

  return inFlightSessionCheck;
}

export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'SmartTechAdminClient');
  }

  const res = await fetch(input, {
    ...init,
    credentials: init.credentials || 'same-origin',
    headers,
  });

  // Only invalidate admin session on HTTP 401 carrying explicit admin session error codes.
  // Never log out on 403, 404, 500, 503, or network errors.
  if (res.status === 401) {
    try {
      const cloned = res.clone();
      const payload = await cloned.json().catch(() => null);
      const code = typeof payload?.code === 'string' ? payload.code : '';
      if (ADMIN_AUTH_TERMINAL_CODES.has(code)) {
        notifyUnauthorized({
          code,
          message: typeof payload?.error === 'string' ? payload.error : undefined,
        });
      }
    } catch {
      // Ignore parse failures so non-JSON 401 responses cannot wipe a valid session
    }
  }

  return res;
}

export interface AdminLockoutResult {
  success: boolean;
  status?: number;
  code?: string;
  message?: string;
}

export async function lockoutAdminSession(): Promise<AdminLockoutResult> {
  try {
    const res = await fetch('/api/admin/auth/lockout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'SmartTechAdminClient',
      },
    });
    const payload = await res.json().catch(() => null);
    if (res.ok && payload?.success) {
      clearAdminSession();
      return {
        success: true,
        status: res.status,
        message:
          payload?.message ||
          'Dashboard Admin telah dikunci. Silakan login kembali untuk membuka akses.',
      };
    }

    if (res.status === 401 && ADMIN_AUTH_TERMINAL_CODES.has(payload?.code || '')) {
      clearAdminSession();
      return {
        success: true,
        status: 401,
        code: payload?.code,
        message: payload?.error || 'Sesi admin telah berakhir.',
      };
    }

    return {
      success: false,
      status: res.status,
      code: payload?.code || `HTTP_${res.status}`,
      message:
        payload?.error ||
        'Gagal mengunci Dashboard Admin karena server sementara tidak tersedia. Silakan coba lagi.',
    };
  } catch {
    return {
      success: false,
      code: 'NETWORK_ERROR',
      message: 'Koneksi ke server terputus saat mengunci Dashboard Admin. Silakan coba lagi.',
    };
  }
}
