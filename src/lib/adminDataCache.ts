// Private in-memory SWR cache strictly for authenticated Admin views.
// NEVER persisted to localStorage/sessionStorage and ALWAYS cleared on logout, lockout, or 401.

interface CacheEntry<T> {
  value: T;
  storedAt: number;
  expiresAt: number;
}

const MAX_ENTRIES = 60;
const store = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

export function getAdminCache<T>(key: string): { value: T; isFresh: boolean } | null {
  const entry = store.get(key);
  if (!entry) return null;
  const now = Date.now();
  return {
    value: entry.value as T,
    isFresh: now < entry.expiresAt,
  };
}

export function setAdminCache<T>(key: string, value: T, ttlMs = 20_000): void {
  if (store.size >= MAX_ENTRIES && !store.has(key)) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  const now = Date.now();
  store.set(key, {
    value,
    storedAt: now,
    expiresAt: now + Math.max(1_000, ttlMs),
  });
}

export function invalidateAdminCache(prefix?: string): void {
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of Array.from(store.keys())) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

export function clearAllAdminCache(): void {
  store.clear();
  inFlight.clear();
}

export async function dedupeAdminRequest<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;
  const promise = fetcher().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}
