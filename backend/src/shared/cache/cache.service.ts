/**
 * Dual-Layer CacheService
 *
 * Orchestrates L1 (in-memory) and L2 (Redis or Valkey) cache layers:
 *   - Reads hit L1 first; on miss, fall through to L2 and backfill L1.
 *   - Writes go to both layers; L2 errors degrade gracefully without
 *     affecting L1 or crashing callers.
 *   - L2 backend is selected at startup via CACHE_L2_PROVIDER env var
 *     ('redis' by default, 'valkey' for the future default).
 *
 * Key convention: all keys are stored with the 'tf:cache:' prefix.
 * Callers may or may not include the prefix — withPrefix() ensures it.
 */

import { Inject, Injectable, Logger } from '@nestjs/common';
import { ICacheService, CacheOptions, CacheStats } from './interfaces/cache.interface';
import { MemoryCacheProvider } from './providers/memory-cache.provider';
import { RedisCacheProvider } from './providers/redis-cache.provider';

/** Injection token for the active L2 provider (Redis or Valkey). */
export const L2_CACHE_PROVIDER = 'L2_CACHE_PROVIDER';

const KEY_PREFIX = 'tf:cache:';
const L1_BACKFILL_TTL_S = 60;

@Injectable()
export class CacheService implements ICacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(
    private readonly l1: MemoryCacheProvider,
    @Inject(L2_CACHE_PROVIDER) private readonly l2: RedisCacheProvider,
  ) {
    const provider = process.env.CACHE_L2_PROVIDER === 'valkey' ? 'Valkey' : 'Redis';
    this.logger.log(`Cache service ready — L2 provider: ${provider}`);
  }

  // ── Public interface ────────────────────────────────────────────────────────

  async get<T>(key: string): Promise<T | null> {
    const k = this.withPrefix(key);

    const l1Hit = await this.l1.get<T>(k);
    if (l1Hit !== null) return l1Hit;

    const l2Hit = await this.l2.get<T>(k);
    if (l2Hit !== null) {
      // Backfill L1 with a short TTL so the next read is hot.
      await this.l1.set(k, l2Hit, { ttl: L1_BACKFILL_TTL_S });
    }
    return l2Hit;
  }

  async set<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    const k = this.withPrefix(key);
    const tasks: Promise<void>[] = [this.l1.set(k, value, options)];
    if (options?.useL2 !== false) {
      tasks.push(this.l2.set(k, value, options));
    }
    await Promise.all(tasks);
  }

  async delete(key: string): Promise<void> {
    const k = this.withPrefix(key);
    await Promise.all([this.l1.delete(k), this.l2.delete(k)]);
  }

  async deletePattern(pattern: string): Promise<number> {
    const p = this.withPrefix(pattern);
    const [l1Count, l2Count] = await Promise.all([
      this.l1.deletePattern(p),
      this.l2.deletePattern(p),
    ]);
    return l1Count + l2Count;
  }

  async has(key: string): Promise<boolean> {
    const k = this.withPrefix(key);
    return (await this.l1.has(k)) || (await this.l2.has(k));
  }

  getStats(): CacheStats {
    const l1 = this.l1.getStats();
    const l2 = this.l2.getStats();
    const totalHits = l1.hits + l2.hits;
    const totalRequests = totalHits + l1.misses + l2.misses;
    return {
      l1,
      l2,
      hitRate: totalRequests > 0 ? (totalHits / totalRequests) * 100 : 0,
    };
  }

  async flush(layer?: 'L1' | 'L2' | 'all'): Promise<void> {
    const target = layer ?? 'all';
    const tasks: Promise<void>[] = [];
    if (target === 'L1' || target === 'all') tasks.push(this.l1.flush());
    if (target === 'L2' || target === 'all') tasks.push(this.l2.flush());
    await Promise.all(tasks);
  }

  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    options?: CacheOptions,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;
    const value = await factory();
    await this.set(key, value, options);
    return value;
  }

  // ── Convenience helpers ─────────────────────────────────────────────────────

  /** Whether the active L2 backend is reachable. */
  isL2Connected(): boolean {
    return this.l2.isConnected;
  }

  /** Number of entries currently in the L1 store. */
  getL1Size(): number {
    return this.l1.size;
  }

  // ── Private ─────────────────────────────────────────────────────────────────

  private withPrefix(key: string): string {
    return key.startsWith(KEY_PREFIX) ? key : `${KEY_PREFIX}${key}`;
  }
}
