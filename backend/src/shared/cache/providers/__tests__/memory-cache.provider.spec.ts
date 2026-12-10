import { MemoryCacheProvider } from '../memory-cache.provider';

describe('MemoryCacheProvider', () => {
  let provider: MemoryCacheProvider;

  beforeEach(() => {
    provider = new MemoryCacheProvider();
  });

  afterEach(() => {
    provider.onModuleDestroy();
    jest.useRealTimers();
  });

  describe('lifecycle', () => {
    it('onModuleInit() starts without errors', () => {
      expect(() => provider.onModuleInit()).not.toThrow();
    });

    it('onModuleDestroy() clears the interval timer without errors', () => {
      provider.onModuleInit();
      expect(() => provider.onModuleDestroy()).not.toThrow();
    });

    it('onModuleDestroy() is safe to call without a prior onModuleInit()', () => {
      expect(() => provider.onModuleDestroy()).not.toThrow();
    });
  });

  describe('get()', () => {
    it('returns null for a key that was never set', async () => {
      expect(await provider.get('absent')).toBeNull();
    });

    it('returns the stored value for a fresh key', async () => {
      await provider.set('k', { x: 1 }, { ttl: 60 });
      expect(await provider.get<{ x: number }>('k')).toEqual({ x: 1 });
    });

    it('returns null and removes the entry after TTL elapses', async () => {
      jest.useFakeTimers();
      await provider.set('k', 'v', { ttl: 1 });
      jest.advanceTimersByTime(1_001);
      expect(await provider.get('k')).toBeNull();
    });

    it('increments misses when key is not found', async () => {
      await provider.get('ghost');
      expect(provider.getStats().misses).toBe(1);
    });

    it('increments hits when key is found', async () => {
      await provider.set('k', 'v');
      await provider.get('k');
      expect(provider.getStats().hits).toBe(1);
    });
  });

  describe('set()', () => {
    it('increases the store size with each new key', async () => {
      await provider.set('a', 1);
      await provider.set('b', 2);
      expect(provider.size).toBe(2);
    });

    it('uses the default 60 s TTL when no options are provided', async () => {
      jest.useFakeTimers();
      await provider.set('k', 'v');
      jest.advanceTimersByTime(59_000);
      expect(await provider.get('k')).toBe('v');
      jest.advanceTimersByTime(1_001);
      expect(await provider.get('k')).toBeNull();
    });
  });

  describe('delete()', () => {
    it('removes an existing key', async () => {
      await provider.set('k', 'v');
      await provider.delete('k');
      expect(await provider.get('k')).toBeNull();
    });

    it('does not throw when deleting a non-existent key', async () => {
      await expect(provider.delete('ghost')).resolves.toBeUndefined();
    });
  });

  describe('deletePattern()', () => {
    it('removes all keys that match the glob pattern and returns the count', async () => {
      await provider.set('user:1', 'a');
      await provider.set('user:2', 'b');
      await provider.set('other:1', 'c');

      const count = await provider.deletePattern('user:*');

      expect(count).toBe(2);
      expect(await provider.get('other:1')).toBe('c');
    });

    it('returns 0 when no keys match', async () => {
      await provider.set('item:1', 'v');
      expect(await provider.deletePattern('nomatch:*')).toBe(0);
    });

    it('handles patterns with a literal prefix and no wildcard', async () => {
      await provider.set('exact', 'v');
      const count = await provider.deletePattern('exact');
      expect(count).toBe(1);
    });
  });

  describe('has()', () => {
    it('returns true for a fresh key', async () => {
      await provider.set('k', 'v');
      expect(await provider.has('k')).toBe(true);
    });

    it('returns false for a missing key', async () => {
      expect(await provider.has('absent')).toBe(false);
    });

    it('returns false and evicts an expired key', async () => {
      jest.useFakeTimers();
      await provider.set('k', 'v', { ttl: 1 });
      jest.advanceTimersByTime(1_001);
      expect(await provider.has('k')).toBe(false);
    });
  });

  describe('flush()', () => {
    it('clears all entries and resets stats', async () => {
      await provider.set('a', 1);
      await provider.set('b', 2);
      await provider.get('a');  // hit

      await provider.flush();

      expect(provider.size).toBe(0);
      expect(provider.getStats().hits).toBe(0);
      expect(provider.getStats().misses).toBe(0);
    });
  });

  describe('getStats()', () => {
    it('reflects the current size and maxSize', async () => {
      await provider.set('k', 'v');
      const stats = provider.getStats();
      expect(stats.size).toBe(1);
      expect(stats.maxSize).toBe(1000);
    });

    it('tracks hits and misses independently', async () => {
      await provider.set('k', 'v');
      await provider.get('k');        // hit
      await provider.get('missing');  // miss
      await provider.get('missing2'); // miss

      const stats = provider.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(2);
    });
  });
});
