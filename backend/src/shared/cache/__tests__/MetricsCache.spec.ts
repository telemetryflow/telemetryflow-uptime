import { MetricsCache, getModuleCache } from '../MetricsCache';

describe('MetricsCache', () => {
  describe('constructor', () => {
    it('stores a value with the default 30 000 ms TTL and retrieves it', () => {
      const cache = new MetricsCache();
      cache.set('k', 'v');
      expect(cache.get('k')).toBe('v');
    });

    it('expires an entry after the custom TTL elapses', () => {
      jest.useFakeTimers();
      const cache = new MetricsCache(100);
      cache.set('k', 'v');
      jest.advanceTimersByTime(101);
      expect(cache.get('k')).toBeUndefined();
      jest.useRealTimers();
    });
  });

  describe('buildKey()', () => {
    it('produces a deterministic key regardless of property insertion order', () => {
      const k1 = MetricsCache.buildKey({ b: 2, a: 1 });
      const k2 = MetricsCache.buildKey({ a: 1, b: 2 });
      expect(k1).toBe(k2);
    });

    it('filters out null and undefined values', () => {
      const key = MetricsCache.buildKey({ a: 1, b: null, c: undefined });
      expect(key).not.toContain('b');
      expect(key).not.toContain('c');
      expect(key).toContain('a');
    });

    it('serializes complex values as JSON', () => {
      const key = MetricsCache.buildKey({ filter: ['x', 'y'] });
      expect(key).toContain(JSON.stringify(['x', 'y']));
    });

    it('returns an empty string for an empty object', () => {
      expect(MetricsCache.buildKey({})).toBe('');
    });
  });

  describe('get()', () => {
    it('returns undefined for a key that was never set', () => {
      const cache = new MetricsCache();
      expect(cache.get('missing')).toBeUndefined();
    });

    it('returns the stored value for a fresh entry', () => {
      const cache = new MetricsCache();
      cache.set('k', { count: 5 });
      expect(cache.get<{ count: number }>('k')).toEqual({ count: 5 });
    });

    it('returns undefined and evicts an expired entry', () => {
      jest.useFakeTimers();
      const cache = new MetricsCache(500);
      cache.set('k', 'value');
      jest.advanceTimersByTime(501);
      expect(cache.get('k')).toBeUndefined();
      jest.useRealTimers();
    });
  });

  describe('set()', () => {
    it('overwrites an existing entry with the new value', () => {
      const cache = new MetricsCache();
      cache.set('k', 'first');
      cache.set('k', 'second');
      expect(cache.get('k')).toBe('second');
    });

    it('evicts the oldest entry when MAX_ENTRIES (500) is reached', () => {
      const cache = new MetricsCache();
      for (let i = 0; i < 500; i++) {
        cache.set(`key-${i}`, i);
      }
      // key-0 has the smallest expiresAt; adding one more triggers eviction
      cache.set('key-overflow', 'overflow');
      expect(cache.get('key-0')).toBeUndefined();
      expect(cache.get('key-overflow')).toBe('overflow');
    });
  });

  describe('clear()', () => {
    it('removes all entries from the cache', () => {
      const cache = new MetricsCache();
      cache.set('a', 1);
      cache.set('b', 2);
      cache.clear();
      expect(cache.get('a')).toBeUndefined();
      expect(cache.get('b')).toBeUndefined();
    });
  });

  describe('getModuleCache()', () => {
    it('returns the same instance for the same module name', () => {
      const c1 = getModuleCache('spec-module-a');
      const c2 = getModuleCache('spec-module-a');
      expect(c1).toBe(c2);
    });

    it('returns distinct instances for different module names', () => {
      const c1 = getModuleCache('spec-module-x');
      const c2 = getModuleCache('spec-module-y');
      expect(c1).not.toBe(c2);
    });

    it('passes a custom TTL to a newly created instance', () => {
      jest.useFakeTimers();
      const cache = getModuleCache('spec-module-ttl-test', 200);
      cache.set('k', 'v');
      jest.advanceTimersByTime(201);
      expect(cache.get('k')).toBeUndefined();
      jest.useRealTimers();
    });
  });
});
