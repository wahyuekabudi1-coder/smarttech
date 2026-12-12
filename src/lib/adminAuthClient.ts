// In-memory admin session token store (never written to localStorage/sessionStorage for XSS defense)

export interface AdminUserInfo {
  email: string;
  name: string;
  role: 'admin';
}

let inMemoryAdminToken: string | null = null;
let inMemoryAdminUser: AdminUserInfo | null = null;
const unauthorizedListeners = new Set<() => void>();

export function setAdminSession(token: string, user: AdminUserInfo): void {
  inMemoryAdminToken = token;
  inMemoryAdminUser = user;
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

export function onAdminUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  clearAdminSession();
  unauthorizedListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  }

  const res = await fetch(input, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    notifyUnauthorized();
  }

  return res;
}
