import { CacheAdminController } from '../cache-admin.controller';
import { CacheService } from '../cache.service';
import type { CacheStats } from '../interfaces/cache.interface';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeStats(overrides: Partial<CacheStats> = {}): CacheStats {
  return {
    l1: { hits: 10, misses: 2, size: 5, maxSize: 1000 },
    l2: { hits: 4, misses: 1, connected: true },
    hitRate: 82.35,
    ...overrides,
  };
}

function makeMockService(): jest.Mocked<CacheService> {
  return {
    getStats: jest.fn().mockReturnValue(makeStats()),
    flush: jest.fn().mockResolvedValue(undefined),
    deletePattern: jest.fn().mockResolvedValue(3),
    delete: jest.fn().mockResolvedValue(undefined),
    has: jest.fn().mockResolvedValue(true),
  } as unknown as jest.Mocked<CacheService>;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('CacheAdminController', () => {
  let controller: CacheAdminController;
  let cacheService: jest.Mocked<CacheService>;

  beforeEach(() => {
    cacheService = makeMockService();
    controller = new CacheAdminController(cacheService);
  });

  describe('getStats()', () => {
    it('delegates to cacheService.getStats() and returns the result', () => {
      const stats = controller.getStats();
      expect(cacheService.getStats).toHaveBeenCalled();
      expect(stats.hitRate).toBe(82.35);
      expect(stats.l1.size).toBe(5);
    });
  });

  describe('getHealth()', () => {
    it('returns "healthy" when L2 is connected', () => {
      const health = controller.getHealth();
      expect(health.status).toBe('healthy');
      expect(health.l2.connected).toBe(true);
    });

    it('returns "healthy" when L1 has a non-negative size even if L2 is disconnected', () => {
      cacheService.getStats.mockReturnValue(
        makeStats({ l2: { hits: 0, misses: 0, connected: false } }),
      );
      const health = controller.getHealth();
      // l1.size = 5 satisfies `size >= 0`, so condition is still true
      expect(health.status).toBe('healthy');
    });

    it('includes L1 size and enabled flag in the response', () => {
      const health = controller.getHealth();
      expect(health.l1.enabled).toBe(true);
      expect(health.l1.size).toBe(5);
    });

    it('includes L2 enabled flag in the response', () => {
      const health = controller.getHealth();
      expect(health.l2.enabled).toBe(true);
    });
  });

  describe('flush()', () => {
    it('calls cacheService.flush() with the supplied layer', async () => {
      const res = await controller.flush('L1');
      expect(cacheService.flush).toHaveBeenCalledWith('L1');
      expect(res.success).toBe(true);
      expect(res.message).toContain('L1');
    });

    it('defaults to "all" when no layer argument is provided', async () => {
      await controller.flush(undefined);
      expect(cacheService.flush).toHaveBeenCalledWith('all');
    });

    it('includes the flushed layer in the success message', async () => {
      const res = await controller.flush('L2');
      expect(res.message).toContain('L2');
    });
  });

  describe('deletePattern()', () => {
    it('returns success with the count of deleted entries', async () => {
      cacheService.deletePattern.mockResolvedValue(5);
      const res = await controller.deletePattern('user:*');
      expect(cacheService.deletePattern).toHaveBeenCalledWith('user:*');
      expect(res.success).toBe(true);
      expect(res.deleted).toBe(5);
    });

    it('returns { success: false, deleted: 0 } for an empty pattern', async () => {
      const res = await controller.deletePattern('');
      expect(res.success).toBe(false);
      expect(res.deleted).toBe(0);
      expect(cacheService.deletePattern).not.toHaveBeenCalled();
    });
  });

  describe('deleteKey()', () => {
    it('deletes the specified key and returns a success message', async () => {
      const res = await controller.deleteKey('session:abc');
      expect(cacheService.delete).toHaveBeenCalledWith('session:abc');
      expect(res.success).toBe(true);
      expect(res.message).toContain('session:abc');
    });

    it('returns { success: false } without calling delete when key is empty', async () => {
      const res = await controller.deleteKey('');
      expect(res.success).toBe(false);
      expect(cacheService.delete).not.toHaveBeenCalled();
    });
  });

  describe('checkExists()', () => {
    it('returns exists: true when the key is present in the cache', async () => {
      cacheService.has.mockResolvedValue(true);
      const res = await controller.checkExists('user:1');
      expect(res.key).toBe('user:1');
      expect(res.exists).toBe(true);
    });

    it('returns exists: false when the key is absent from the cache', async () => {
      cacheService.has.mockResolvedValue(false);
      const res = await controller.checkExists('ghost');
      expect(res.key).toBe('ghost');
      expect(res.exists).toBe(false);
    });
  });
});
