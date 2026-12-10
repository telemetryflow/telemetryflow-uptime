import { ValkeyCacheProvider } from '../valkey-cache.provider';
import { RedisCacheProvider } from '../redis-cache.provider';

// Access protected getters via any-cast to avoid TS access modifiers in tests.
function host(p: ValkeyCacheProvider): string {
  return (p as unknown as { redisHost: string }).redisHost;
}
function port(p: ValkeyCacheProvider): number {
  return (p as unknown as { redisPort: number }).redisPort;
}
function password(p: ValkeyCacheProvider): string | undefined {
  return (p as unknown as { redisPassword: string | undefined }).redisPassword;
}
function db(p: ValkeyCacheProvider): number {
  return (p as unknown as { redisDb: number }).redisDb;
}

describe('ValkeyCacheProvider', () => {
  const MANAGED = ['VALKEY_HOST', 'VALKEY_PORT', 'VALKEY_PASSWORD', 'VALKEY_DB',
                   'REDIS_HOST', 'REDIS_PORT', 'REDIS_PASSWORD', 'REDIS_DB'] as const;
  const saved: Partial<Record<string, string>> = {};

  beforeEach(() => {
    MANAGED.forEach((k) => { saved[k] = process.env[k]; delete process.env[k]; });
  });

  afterEach(() => {
    MANAGED.forEach((k) => {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    });
  });

  it('extends RedisCacheProvider', () => {
    expect(new ValkeyCacheProvider()).toBeInstanceOf(RedisCacheProvider);
  });

  describe('redisHost', () => {
    it('prefers VALKEY_HOST over REDIS_HOST', () => {
      process.env.VALKEY_HOST = 'valkey.internal';
      process.env.REDIS_HOST = 'redis.internal';
      expect(host(new ValkeyCacheProvider())).toBe('valkey.internal');
    });

    it('falls back to REDIS_HOST when VALKEY_HOST is absent', () => {
      process.env.REDIS_HOST = 'redis.fallback';
      expect(host(new ValkeyCacheProvider())).toBe('redis.fallback');
    });

    it('defaults to "localhost" when neither is set', () => {
      expect(host(new ValkeyCacheProvider())).toBe('localhost');
    });
  });

  describe('redisPort', () => {
    it('prefers VALKEY_PORT over REDIS_PORT', () => {
      process.env.VALKEY_PORT = '6380';
      process.env.REDIS_PORT = '6381';
      expect(port(new ValkeyCacheProvider())).toBe(6380);
    });

    it('falls back to REDIS_PORT when VALKEY_PORT is absent', () => {
      process.env.REDIS_PORT = '6382';
      expect(port(new ValkeyCacheProvider())).toBe(6382);
    });

    it('defaults to 6379 when neither is set', () => {
      expect(port(new ValkeyCacheProvider())).toBe(6379);
    });
  });

  describe('redisPassword', () => {
    it('prefers VALKEY_PASSWORD over REDIS_PASSWORD', () => {
      process.env.VALKEY_PASSWORD = 'valkey-secret';
      process.env.REDIS_PASSWORD = 'redis-secret';
      expect(password(new ValkeyCacheProvider())).toBe('valkey-secret');
    });

    it('falls back to REDIS_PASSWORD when VALKEY_PASSWORD is absent', () => {
      process.env.REDIS_PASSWORD = 'redis-secret';
      expect(password(new ValkeyCacheProvider())).toBe('redis-secret');
    });

    it('returns undefined when no password is set', () => {
      expect(password(new ValkeyCacheProvider())).toBeUndefined();
    });
  });

  describe('redisDb', () => {
    it('prefers VALKEY_DB over REDIS_DB', () => {
      process.env.VALKEY_DB = '2';
      process.env.REDIS_DB = '1';
      expect(db(new ValkeyCacheProvider())).toBe(2);
    });

    it('falls back to REDIS_DB when VALKEY_DB is absent', () => {
      process.env.REDIS_DB = '5';
      expect(db(new ValkeyCacheProvider())).toBe(5);
    });

    it('defaults to 0 when neither is set', () => {
      expect(db(new ValkeyCacheProvider())).toBe(0);
    });
  });
});
