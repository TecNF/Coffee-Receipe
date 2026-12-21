/**
 * Tiny in-memory TTL cache. Server-side only — the whole point is to keep
 * expensive third-party calls (YouTube charges 100 quota units per search)
 * off the hot path. Per-process: fine for a single-user app / dev; a
 * multi-instance deploy would swap this for Redis without changing callers.
 */

interface Entry<T> {
  value: T;
  expires: number;
  storedAt: number;
}

const store = new Map<string, Entry<unknown>>();

export function cacheGet<T>(key: string): { value: T; ageMs: number } | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    store.delete(key);
    return null;
  }
  return { value: entry.value as T, ageMs: Date.now() - entry.storedAt };
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, { value, expires: Date.now() + ttlMs, storedAt: Date.now() });
}

/** Cheap daily quota counter for YouTube (resets at UTC midnight). */
const QUOTA_KEY = "yt-quota";
const DAY_MS = 86_400_000;

export function addQuota(units: number): number {
  const entry = cacheGet<{ day: number; used: number }>(QUOTA_KEY);
  const now = Date.now();
  const day = Math.floor(now / DAY_MS);
  const used = (entry && entry.value.day === day ? entry.value.used : 0) + units;
  cacheSet(QUOTA_KEY, { day, used }, DAY_MS - (now % DAY_MS));
  return used;
}

export function getQuota(): number {
  const entry = cacheGet<{ day: number; used: number }>(QUOTA_KEY);
  const day = Math.floor(Date.now() / DAY_MS);
  return entry && entry.value.day === day ? entry.value.used : 0;
}
