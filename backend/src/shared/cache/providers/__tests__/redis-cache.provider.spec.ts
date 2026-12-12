// ioredis 5.x exports a *callable module* (`module.exports = Redis`) with no
// `__esModule` flag. Jest 30's automocker no longer reconstructs the static
// `.Redis` / `.default` members of a callable-module automock, so a bare
// `jest.mock('ioredis')` leaves the named `Redis` import `undefined`. Provide
// an explicit factory so the mock constructor is deterministic across versions.
jest.mock('ioredis', () => {
  const RedisMock = jest.fn();
  return { __esModule: true, Redis: RedisMock, default: RedisMock };
});

import { Redis } from 'ioredis';
import { RedisCacheProvider } from '../redis-cache.provider';

const MockRedis = Redis as jest.MockedClass<typeof Redis>;

// Build a mock Redis client that simulates a connected, functioning instance.
function buildMockClient() {
  return {
    on: jest.fn().mockReturnThis(),
    connect: jest.fn().mockResolvedValue(undefined),
    quit: jest.fn().mockResolvedValue('OK'),
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    exists: jest.fn().mockResolvedValue(0),
    scan: jest.fn().mockResolvedValue(['0', []]),
    status: 'ready' as string,
  };
}

describe('RedisCacheProvider', () => {
  let provider: RedisCacheProvider;
  let mockClient: ReturnType<typeof buildMockClient>;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockClient = buildMockClient();
    MockRedis.mockImplementation(() => mockClient as unknown as Redis);
    provider = new RedisCacheProvider();
    await provider.onModuleInit();
  });

  afterEach(async () => {
    await provider.onModuleDestroy();
  });

  describe('isConnected', () => {
    it('returns true when the client status is "ready"', () => {
      mockClient.status = 'ready';
      expect(provider.isConnected).toBe(true);
    });

    it('returns false when the client has not been initialised', () => {
      // A fresh provider without onModuleInit has no client
      const uninitialised = new RedisCacheProvider();
      expect(uninitialised.isConnected).toBe(false);
    });
  });

  describe('get()', () => {
    it('returns null when the client is not available', async () => {
      const offline = new RedisCacheProvider();
      expect(await offline.get('k')).toBeNull();
    });

    it('returns the parsed JSON value on a cache hit', async () => {
      mockClient.get.mockResolvedValue(JSON.stringify({ x: 1 }));
      const result = await provider.get<{ x: number }>('mykey');
      expect(result).toEqual({ x: 1 });
    });

    it('returns null on a cache miss and increments the miss counter', async () => {
      mockClient.get.mockResolvedValue(null);
      const result = await provider.get('k');
      expect(result).toBeNull();
      expect(provider.getStats().misses).toBe(1);
    });

    it('returns null and swallows Redis errors gracefully', async () => {
      mockClient.get.mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(provider.get('k')).resolves.toBeNull();
    });

    it('prefixes the key before calling Redis', async () => {
      await provider.get('user:1');
      expect(mockClient.get).toHaveBeenCalledWith('tf:cache:user:1');
    });
  });

  describe('set()', () => {
    it('calls setex with the prefixed key, TTL, and JSON-serialised value', async () => {
      await provider.set('mykey', { a: 1 }, { ttl: 300 });
      expect(mockClient.setex).toHaveBeenCalledWith(
        'tf:cache:mykey',
        300,
        JSON.stringify({ a: 1 }),
      );
    });

    it('uses the default 1800 s TTL when no options are supplied', async () => {
      await provider.set('k', 'v');
      expect(mockClient.setex).toHaveBeenCalledWith(
        expect.any(String),
        1800,
        expect.any(String),
      );
    });

    it('returns undefined and swallows Redis errors gracefully', async () => {
      mockClient.setex.mockRejectedValue(new Error('OOM'));
      await expect(provider.set('k', 'v')).resolves.toBeUndefined();
    });
  });

  describe('delete()', () => {
    it('calls del with the prefixed key', async () => {
      await provider.delete('user:1');
      expect(mockClient.del).toHaveBeenCalledWith('tf:cache:user:1');
    });

    it('is a no-op when the client is unavailable', async () => {
      const offline = new RedisCacheProvider();
      await expect(offline.delete('k')).resolves.toBeUndefined();
    });
  });

  describe('deletePattern()', () => {
    it('uses SCAN + DEL and returns the count of deleted keys', async () => {
      mockClient.scan.mockResolvedValueOnce(['0', ['tf:cache:user:1', 'tf:cache:user:2']]);
      mockClient.del.mockResolvedValue(2);

      const count = await provider.deletePattern('user:*');

      expect(mockClient.scan).toHaveBeenCalled();
      expect(count).toBe(2);
    });

    it('returns 0 when the client is unavailable', async () => {
      const offline = new RedisCacheProvider();
      expect(await offline.deletePattern('user:*')).toBe(0);
    });

    it('returns 0 when no keys match', async () => {
      mockClient.scan.mockResolvedValueOnce(['0', []]);
      expect(await provider.deletePattern('nomatch:*')).toBe(0);
    });
  });

  describe('has()', () => {
    it('returns true when the key exists', async () => {
      mockClient.exists.mockResolvedValue(1);
      expect(await provider.has('k')).toBe(true);
    });

    it('returns false when the key does not exist', async () => {
      mockClient.exists.mockResolvedValue(0);
      expect(await provider.has('k')).toBe(false);
    });

    it('returns false and swallows errors gracefully', async () => {
      mockClient.exists.mockRejectedValue(new Error('READONLY'));
      await expect(provider.has('k')).resolves.toBe(false);
    });
  });

  describe('flush()', () => {
    it('scans with the key prefix pattern and deletes all matching keys', async () => {
      mockClient.scan.mockResolvedValueOnce(['0', ['tf:cache:a', 'tf:cache:b']]);
      mockClient.del.mockResolvedValue(2);

      await provider.flush();

      expect(mockClient.scan).toHaveBeenCalledWith('0', 'MATCH', 'tf:cache:*', 'COUNT', 100);
    });
  });

  describe('getStats()', () => {
    it('increments hits after a successful get', async () => {
      mockClient.get.mockResolvedValue(JSON.stringify('value'));
      await provider.get('k');
      expect(provider.getStats().hits).toBe(1);
    });

    it('reports the current connection status', () => {
      const stats = provider.getStats();
      expect(stats.connected).toBe(provider.isConnected);
    });
  });

  describe('onModuleDestroy()', () => {
    it('calls quit() on the active client', async () => {
      await provider.onModuleDestroy();
      expect(mockClient.quit).toHaveBeenCalled();
    });

    it('is safe to call a second time without errors', async () => {
      await provider.onModuleDestroy();
      await expect(provider.onModuleDestroy()).resolves.toBeUndefined();
    });
  });
});
