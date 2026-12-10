import { CACHE_SERVICE } from '../cache.interface';
import type { CacheOptions, CacheEntry, CacheStats } from '../cache.interface';

describe('cache.interface', () => {
  describe('CACHE_SERVICE token', () => {
    it('is a Symbol', () => {
      expect(typeof CACHE_SERVICE).toBe('symbol');
    });

    it('is unique — not equal to another Symbol with the same description', () => {
      expect(CACHE_SERVICE).not.toBe(Symbol('CACHE_SERVICE'));
    });
  });

  describe('CacheOptions', () => {
    it('accepts all optional fields', () => {
      const opts: CacheOptions = { ttl: 300, prefix: 'user', useL2: false };
      expect(opts.ttl).toBe(300);
      expect(opts.prefix).toBe('user');
      expect(opts.useL2).toBe(false);
    });

    it('allows an empty object (all fields optional)', () => {
      const opts: CacheOptions = {};
      expect(opts.ttl).toBeUndefined();
      expect(opts.prefix).toBeUndefined();
      expect(opts.useL2).toBeUndefined();
    });
  });

  describe('CacheEntry', () => {
    it('accepts L1 as the layer value', () => {
      const entry: CacheEntry<number> = { value: 42, expiresAt: 9999, layer: 'L1' };
      expect(entry.layer).toBe('L1');
      expect(entry.value).toBe(42);
    });

    it('accepts L2 as the layer value', () => {
      const entry: CacheEntry<string> = { value: 'hello', expiresAt: 9999, layer: 'L2' };
      expect(entry.layer).toBe('L2');
    });
  });

  describe('CacheStats', () => {
    it('holds nested l1/l2 stats and an overall hitRate', () => {
      const stats: CacheStats = {
        l1: { hits: 10, misses: 5, size: 3, maxSize: 1000 },
        l2: { hits: 7, misses: 3, connected: true },
        hitRate: 68,
      };
      expect(stats.l1.maxSize).toBe(1000);
      expect(stats.l2.connected).toBe(true);
      expect(stats.hitRate).toBe(68);
    });

    it('allows hitRate to be zero', () => {
      const stats: CacheStats = {
        l1: { hits: 0, misses: 0, size: 0, maxSize: 1000 },
        l2: { hits: 0, misses: 0, connected: false },
        hitRate: 0,
      };
      expect(stats.hitRate).toBe(0);
      expect(stats.l2.connected).toBe(false);
    });
  });
});
