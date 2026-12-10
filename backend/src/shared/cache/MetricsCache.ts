/**
 * Simple TTL in-memory cache for time-series metric queries.
 * Avoids redundant ClickHouse round-trips when multiple chart panels
 * request overlapping data within the same page load.
 *
 * L1 cache only — no Redis dependency required.
 * TTL: 30 seconds (short enough for live data freshness).
 *
 * Shared across ALL db-monitoring modules.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 30_000;
const MAX_ENTRIES = 500;

export class MetricsCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private readonly ttlMs: number;

  constructor(ttlMs: number = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs;
  }

  /**
   * Build a deterministic cache key from query parameters.
   */
  static buildKey(parts: Record<string, unknown>): string {
    const entries = Object.entries(parts)
      .filter(([, v]) => v !== undefined && v !== null)
      .sort(([a], [b]) => a.localeCompare(b));
    return entries.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join('|');
  }

  get<T>(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T): void {
    if (this.cache.size >= MAX_ENTRIES) {
      this.evictOldest();
    }
    this.cache.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  clear(): void {
    this.cache.clear();
  }

  private evictOldest(): void {
    let oldestKey: string | undefined;
    let oldestTime = Infinity;
    for (const [k, v] of this.cache) {
      if (v.expiresAt < oldestTime) {
        oldestTime = v.expiresAt;
        oldestKey = k;
      }
    }
    if (oldestKey) this.cache.delete(oldestKey);
  }
}

/**
 * Per-module singleton cache instances.
 * Each module gets its own cache to avoid key collisions.
 */
const moduleCaches = new Map<string, MetricsCache>();

export function getModuleCache(moduleName: string, ttlMs?: number): MetricsCache {
  if (!moduleCaches.has(moduleName)) {
    moduleCaches.set(moduleName, new MetricsCache(ttlMs));
  }
  return moduleCaches.get(moduleName)!;
}
