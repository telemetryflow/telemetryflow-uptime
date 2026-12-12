/**
 * L1 In-Memory Cache Provider
 *
 * Fast, process-local cache with a 60 s default TTL and a 1 000-entry cap.
 * Entries that exceed the cap evict the oldest key (insertion-order Map).
 * A periodic cleanup timer purges stale entries every 30 s.
 */

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { CacheOptions, CacheStats } from '../interfaces/cache.interface';

const L1_DEFAULT_TTL_S = 60;
const L1_MAX_SIZE = 1000;
const L1_CLEANUP_INTERVAL_MS = 30_000;

interface L1Entry {
  value: unknown;
  expiresAt: number;
}

@Injectable()
export class MemoryCacheProvider implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MemoryCacheProvider.name);
  private readonly store = new Map<string, L1Entry>();
  private cleanupTimer: NodeJS.Timeout | null = null;

  private hits = 0;
  private misses = 0;

  onModuleInit(): void {
    this.cleanupTimer = setInterval(() => this.evictExpired(), L1_CLEANUP_INTERVAL_MS);
    this.logger.log(`L1 memory cache started (TTL: ${L1_DEFAULT_TTL_S}s, maxSize: ${L1_MAX_SIZE})`);
  }

  onModuleDestroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return null;
    }
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      this.misses++;
      return null;
    }
    this.hits++;
    return entry.value as T;
  }

  async set<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    if (this.store.size >= L1_MAX_SIZE) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    const ttl = options?.ttl ?? L1_DEFAULT_TTL_S;
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttl * 1_000,
    });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async deletePattern(pattern: string): Promise<number> {
    // Escape regex metacharacters except * (not in the class below), which
    // then becomes `.*`. The `*` is left unescaped by the class, so the
    // conversion must target the bare `*`, not an escaped `\*`.
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escaped.replace(/\*/g, '.*')}$`);
    let count = 0;
    for (const key of this.store.keys()) {
      if (regex.test(key)) {
        this.store.delete(key);
        count++;
      }
    }
    return count;
  }

  async has(key: string): Promise<boolean> {
    const entry = this.store.get(key);
    if (!entry) return false;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  async flush(): Promise<void> {
    this.store.clear();
    this.hits = 0;
    this.misses = 0;
    this.logger.log('L1 memory cache flushed');
  }

  getStats(): CacheStats['l1'] {
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.store.size,
      maxSize: L1_MAX_SIZE,
    };
  }

  get size(): number {
    return this.store.size;
  }

  private evictExpired(): void {
    const now = Date.now();
    let removed = 0;
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt <= now) {
        this.store.delete(key);
        removed++;
      }
    }
    if (removed > 0) {
      this.logger.debug(`L1 evicted ${removed} expired entries`);
    }
  }
}
