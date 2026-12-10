/**
 * L2 Redis Cache Provider
 *
 * Wraps ioredis for distributed L2 caching.
 * Configured via REDIS_HOST / REDIS_PORT / REDIS_PASSWORD / REDIS_DB env vars.
 *
 * Key safety: uses SCAN + DEL instead of KEYS * to avoid blocking Redis
 * under production load.
 *
 * L2 errors are logged and swallowed so a Redis outage degrades gracefully
 * without crashing the application.
 */

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';
import { CacheOptions } from '../interfaces/cache.interface';

const SCAN_BATCH = 100;

export interface L2Stats {
  hits: number;
  misses: number;
  connected: boolean;
}

@Injectable()
export class RedisCacheProvider implements OnModuleInit, OnModuleDestroy {
  // Allow subclass to resolve its own logger name via this.constructor.name.
  protected readonly logger: Logger;
  protected client: Redis | null = null;

  private hits = 0;
  private misses = 0;

  constructor() {
    // Using this.constructor.name so ValkeyCacheProvider logs as "ValkeyCacheProvider".
    this.logger = new Logger(this.constructor.name);
  }

  // ── Overridable config ──────────────────────────────────────────────────────

  protected get redisHost(): string {
    return process.env.REDIS_HOST ?? 'localhost';
  }

  protected get redisPort(): number {
    return parseInt(process.env.REDIS_PORT ?? '6379', 10);
  }

  protected get redisPassword(): string | undefined {
    return process.env.REDIS_PASSWORD || undefined;
  }

  protected get redisDb(): number {
    return parseInt(process.env.REDIS_DB ?? '0', 10);
  }

  protected get keyPrefix(): string {
    return process.env.CACHE_KEY_PREFIX ?? 'tf:cache:';
  }

  protected get defaultTtl(): number {
    return parseInt(process.env.CACHE_L2_TTL ?? '1800', 10);
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      this.logger.log('L2 cache connection closed');
    }
  }

  protected async connect(): Promise<void> {
    try {
      const host = this.redisHost;
      const port = this.redisPort;

      this.client = new Redis({
        host,
        port,
        password: this.redisPassword,
        db: this.redisDb,
        connectTimeout: 5_000,
        commandTimeout: 3_000,
        lazyConnect: true,
        retryStrategy: (times: number): number | null => {
          if (times > 3) {
            this.logger.warn(`${this.constructor.name} failed after 3 attempts — L2 cache disabled`);
            return null;
          }
          return Math.min(times * 200, 2_000);
        },
      });

      this.client.on('error', (err: Error) => {
        this.logger.error(`${this.constructor.name} error: ${err.message}`);
      });

      this.client.on('connect', () => {
        this.logger.log(`L2 cache connected at ${host}:${port} (db=${this.redisDb})`);
      });

      await this.client.connect();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Failed to connect (${this.constructor.name}): ${message} — L2 disabled`);
      this.client = null;
    }
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  get isConnected(): boolean {
    return this.client?.status === 'ready';
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.client) return null;
    try {
      const raw = await this.client.get(this.prefixKey(key));
      if (raw === null) {
        this.misses++;
        return null;
      }
      this.hits++;
      return JSON.parse(raw) as T;
    } catch (err: unknown) {
      this.logger.error(`get error: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  async set<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    if (!this.client) return;
    try {
      const ttl = options?.ttl ?? this.defaultTtl;
      await this.client.setex(this.prefixKey(key), ttl, JSON.stringify(value));
    } catch (err: unknown) {
      this.logger.error(`set error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async delete(key: string): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.del(this.prefixKey(key));
    } catch (err: unknown) {
      this.logger.error(`delete error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  /**
   * Delete all keys matching a glob pattern.
   * Uses SCAN + DEL in batches — safe for production (never blocks Redis).
   */
  async deletePattern(pattern: string): Promise<number> {
    if (!this.client) return 0;
    try {
      return await this.scanAndDelete(this.prefixKey(pattern));
    } catch (err: unknown) {
      this.logger.error(`deletePattern error: ${err instanceof Error ? err.message : String(err)}`);
      return 0;
    }
  }

  async has(key: string): Promise<boolean> {
    if (!this.client) return false;
    try {
      const result = await this.client.exists(this.prefixKey(key));
      return result === 1;
    } catch (err: unknown) {
      this.logger.error(`has error: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  async flush(): Promise<void> {
    if (!this.client) return;
    try {
      const deleted = await this.scanAndDelete(`${this.keyPrefix}*`);
      this.hits = 0;
      this.misses = 0;
      this.logger.log(`L2 cache flushed (${deleted} keys)`);
    } catch (err: unknown) {
      this.logger.error(`flush error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  getStats(): L2Stats {
    return {
      hits: this.hits,
      misses: this.misses,
      connected: this.isConnected,
    };
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  protected prefixKey(key: string): string {
    return key.startsWith(this.keyPrefix) ? key : `${this.keyPrefix}${key}`;
  }

  /**
   * Iterate with SCAN to find keys matching `pattern`, then delete in batches.
   * Never uses KEYS which blocks the Redis event loop.
   */
  private async scanAndDelete(pattern: string): Promise<number> {
    if (!this.client) return 0;
    let cursor = '0';
    let deleted = 0;
    do {
      const [nextCursor, keys] = await this.client.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        SCAN_BATCH,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await this.client.del(...keys);
      }
    } while (cursor !== '0');
    return deleted;
  }
}
