// Admin client session helper: relies on HttpOnly server cookie + optional in-memory token
// (never persisted to browser storage for XSS protection).

export interface AdminUserInfo {
  email: string;
  name: string;
  role: 'admin';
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

let inMemoryAdminToken: string | null = null;
let inMemoryAdminUser: AdminUserInfo | null = null;
let unauthorizedDispatched = false;
let inFlightSessionCheck: Promise<AdminSessionCheckResult> | null = null;
const unauthorizedListeners = new Set<(event: AdminUnauthorizedEvent) => void>();

export function setAdminSession(token: string | null, user: AdminUserInfo): void {
  inMemoryAdminToken = token && token.trim() ? token.trim() : null;
  inMemoryAdminUser = user;
  unauthorizedDispatched = false;
}

export function clearAdminSession(): void {
  inMemoryAdminToken = null;
  inMemoryAdminUser = null;
}

export function getAdminToken(): string | null {
  return inMemoryAdminToken;
}

export function getAdminUser(): AdminUserInfo | null {
  return inMemoryAdminUser;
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
    const headers = new Headers();
    headers.set('X-Requested-With', 'SmartTechAdminClient');
    if (inMemoryAdminToken) {
      headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
    }

    try {
      const res = await fetch('/api/admin/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        headers,
      });

      const payload = await res.json().catch(() => null);
      const code = typeof payload?.code === 'string' ? payload.code : '';

      if (res.ok && payload?.success && payload?.user) {
        setAdminSession(inMemoryAdminToken, payload.user as AdminUserInfo);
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

      // Transient server errors (500/503) or configuration errors must NOT be treated as normal unauthenticated logout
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
  if (inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  }

  const res = await fetch(input, {
    ...init,
    credentials: init.credentials || 'same-origin',
    headers,
  });

  // Only invalidate admin session on HTTP 401 carrying explicit admin session error codes.
  // Never log out on 403, 404, 500, 503, or generic business 401 responses.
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
      // Ignore parse failures so transient non-JSON 401 responses cannot wipe a valid session
    }
  }

  return res;
}
