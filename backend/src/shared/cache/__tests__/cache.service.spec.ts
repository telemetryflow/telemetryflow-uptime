import { CacheService } from '../cache.service';
import { MemoryCacheProvider } from '../providers/memory-cache.provider';
import { RedisCacheProvider } from '../providers/redis-cache.provider';

const makeL1 = (): jest.Mocked<MemoryCacheProvider> =>
  ({
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    deletePattern: jest.fn().mockResolvedValue(0),
    has: jest.fn().mockResolvedValue(false),
    flush: jest.fn().mockResolvedValue(undefined),
    getStats: jest.fn().mockReturnValue({ hits: 0, misses: 0, size: 0, maxSize: 1000 }),
    size: 0,
  }) as unknown as jest.Mocked<MemoryCacheProvider>;

const makeL2 = (): jest.Mocked<RedisCacheProvider> =>
  ({
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    deletePattern: jest.fn().mockResolvedValue(0),
    has: jest.fn().mockResolvedValue(false),
    flush: jest.fn().mockResolvedValue(undefined),
    getStats: jest.fn().mockReturnValue({ hits: 0, misses: 0, connected: false }),
    isConnected: false,
  }) as unknown as jest.Mocked<RedisCacheProvider>;

describe('CacheService', () => {
  let service: CacheService;
  let l1: ReturnType<typeof makeL1>;
  let l2: ReturnType<typeof makeL2>;

  beforeEach(() => {
    l1 = makeL1();
    l2 = makeL2();
    service = new CacheService(l1, l2);
  });

  describe('get()', () => {
    it('returns L1 hit without touching L2', async () => {
      l1.get.mockResolvedValue('cached-value');

      const result = await service.get('mykey');

      expect(result).toBe('cached-value');
      expect(l2.get).not.toHaveBeenCalled();
    });

    it('falls through to L2 on L1 miss and backfills L1 with a 60 s TTL', async () => {
      l1.get.mockResolvedValue(null);
      l2.get.mockResolvedValue('l2-value');

      const result = await service.get('mykey');

      expect(result).toBe('l2-value');
      expect(l1.set).toHaveBeenCalledWith('tf:cache:mykey', 'l2-value', { ttl: 60 });
    });

    it('returns null when both layers miss', async () => {
      l1.get.mockResolvedValue(null);
      l2.get.mockResolvedValue(null);

      expect(await service.get('missing')).toBeNull();
    });

    it('prepends tf:cache: prefix to the key', async () => {
      await service.get('user:1');

      expect(l1.get).toHaveBeenCalledWith('tf:cache:user:1');
    });

    it('does not double-prefix an already-prefixed key', async () => {
      await service.get('tf:cache:already-prefixed');

      expect(l1.get).toHaveBeenCalledWith('tf:cache:already-prefixed');
      expect(l1.get).not.toHaveBeenCalledWith('tf:cache:tf:cache:already-prefixed');
    });
  });

  describe('set()', () => {
    it('writes to both L1 and L2 by default', async () => {
      await service.set('k', 'v', { ttl: 30 });

      expect(l1.set).toHaveBeenCalledWith('tf:cache:k', 'v', { ttl: 30 });
      expect(l2.set).toHaveBeenCalledWith('tf:cache:k', 'v', { ttl: 30 });
    });

    it('skips L2 when useL2 is explicitly false', async () => {
      await service.set('k', 'v', { useL2: false });

      expect(l1.set).toHaveBeenCalled();
      expect(l2.set).not.toHaveBeenCalled();
    });
  });

  describe('delete()', () => {
    it('deletes from both L1 and L2', async () => {
      await service.delete('user:1');

      expect(l1.delete).toHaveBeenCalledWith('tf:cache:user:1');
      expect(l2.delete).toHaveBeenCalledWith('tf:cache:user:1');
    });
  });

  describe('deletePattern()', () => {
    it('returns the sum of deleted entries from both layers', async () => {
      l1.deletePattern.mockResolvedValue(3);
      l2.deletePattern.mockResolvedValue(7);

      const count = await service.deletePattern('user:*');

      expect(count).toBe(10);
    });
  });

  describe('has()', () => {
    it('returns true when key exists in L1', async () => {
      l1.has.mockResolvedValue(true);

      expect(await service.has('k')).toBe(true);
      expect(l2.has).not.toHaveBeenCalled();
    });

    it('returns true when key exists only in L2', async () => {
      l1.has.mockResolvedValue(false);
      l2.has.mockResolvedValue(true);

      expect(await service.has('k')).toBe(true);
    });

    it('returns false when key is absent from both layers', async () => {
      l1.has.mockResolvedValue(false);
      l2.has.mockResolvedValue(false);

      expect(await service.has('k')).toBe(false);
    });
  });

  describe('getStats()', () => {
    it('computes hitRate correctly from both layers', () => {
      // totalHits = 8 + 2 = 10, totalRequests = 10 + 2 + 2 = 14, hitRate ≈ 71.43
      l1.getStats.mockReturnValue({ hits: 8, misses: 2, size: 10, maxSize: 1000 });
      l2.getStats.mockReturnValue({ hits: 2, misses: 2, connected: true });

      const stats = service.getStats();

      expect(stats.hitRate).toBeCloseTo(71.43, 1);
      expect(stats.l1.hits).toBe(8);
      expect(stats.l2.connected).toBe(true);
    });

    it('returns 0 hitRate when no requests have been recorded', () => {
      l1.getStats.mockReturnValue({ hits: 0, misses: 0, size: 0, maxSize: 1000 });
      l2.getStats.mockReturnValue({ hits: 0, misses: 0, connected: false });

      expect(service.getStats().hitRate).toBe(0);
    });
  });

  describe('flush()', () => {
    it('flushes only L1 when layer is "L1"', async () => {
      await service.flush('L1');

      expect(l1.flush).toHaveBeenCalled();
      expect(l2.flush).not.toHaveBeenCalled();
    });

    it('flushes only L2 when layer is "L2"', async () => {
      await service.flush('L2');

      expect(l2.flush).toHaveBeenCalled();
      expect(l1.flush).not.toHaveBeenCalled();
    });

    it('flushes both layers when called with no argument', async () => {
      await service.flush();

      expect(l1.flush).toHaveBeenCalled();
      expect(l2.flush).toHaveBeenCalled();
    });
  });

  describe('getOrSet()', () => {
    it('returns cached value without invoking the factory', async () => {
      l1.get.mockResolvedValue('hit');
      const factory = jest.fn();

      const result = await service.getOrSet('k', factory, { ttl: 60 });

      expect(result).toBe('hit');
      expect(factory).not.toHaveBeenCalled();
    });

    it('calls the factory and caches the result on a cache miss', async () => {
      l1.get.mockResolvedValue(null);
      l2.get.mockResolvedValue(null);
      const factory = jest.fn().mockResolvedValue('fresh');

      const result = await service.getOrSet('k', factory);

      expect(result).toBe('fresh');
      expect(l1.set).toHaveBeenCalledWith('tf:cache:k', 'fresh', undefined);
    });
  });

  describe('helpers', () => {
    it('isL2Connected() delegates to l2.isConnected', () => {
      Object.defineProperty(l2, 'isConnected', { get: () => true, configurable: true });
      expect(service.isL2Connected()).toBe(true);
    });

    it('getL1Size() delegates to l1.size', () => {
      Object.defineProperty(l1, 'size', { get: () => 42, configurable: true });
      expect(service.getL1Size()).toBe(42);
    });
  });
});
