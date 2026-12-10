import { getCacheConfig, CACHE_CONFIG } from '../cache.config';

describe('cache.config', () => {
  const MANAGED_KEYS = [
    'CACHE_L1_ENABLED',
    'CACHE_L1_TTL',
    'CACHE_L1_MAX_SIZE',
    'CACHE_L2_ENABLED',
    'REDIS_HOST',
    'REDIS_PORT',
    'REDIS_PASSWORD',
    'REDIS_DB',
    'CACHE_L2_TTL',
    'CACHE_KEY_PREFIX',
    'REDIS_CONNECT_TIMEOUT',
    'REDIS_COMMAND_TIMEOUT',
  ] as const;

  const saved: Partial<Record<string, string>> = {};

  beforeEach(() => {
    MANAGED_KEYS.forEach((k) => {
      saved[k] = process.env[k];
      delete process.env[k];
    });
  });

  afterEach(() => {
    MANAGED_KEYS.forEach((k) => {
      if (saved[k] === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = saved[k];
      }
    });
  });

  describe('getCacheConfig()', () => {
    it('returns built-in defaults when no env vars are set', () => {
      const config = getCacheConfig();

      expect(config.l1.enabled).toBe(true);
      expect(config.l1.ttl).toBe(60);
      expect(config.l1.maxSize).toBe(1000);
      expect(config.l2.host).toBe('localhost');
      expect(config.l2.port).toBe(6379);
      expect(config.l2.ttl).toBe(1800);
      expect(config.l2.keyPrefix).toBe('tf:cache:');
      expect(config.l2.connectTimeout).toBe(5000);
      expect(config.l2.commandTimeout).toBe(3000);
    });

    it('disables L1 when CACHE_L1_ENABLED is "false"', () => {
      process.env.CACHE_L1_ENABLED = 'false';
      expect(getCacheConfig().l1.enabled).toBe(false);
    });

    it('keeps L1 enabled for any value other than "false"', () => {
      process.env.CACHE_L1_ENABLED = 'true';
      expect(getCacheConfig().l1.enabled).toBe(true);
    });

    it('enables L2 when REDIS_HOST is set', () => {
      process.env.REDIS_HOST = 'redis.example.com';
      const config = getCacheConfig();
      expect(config.l2.enabled).toBe(true);
      expect(config.l2.host).toBe('redis.example.com');
    });

    it('enables L2 when CACHE_L2_ENABLED is "true" even without REDIS_HOST', () => {
      process.env.CACHE_L2_ENABLED = 'true';
      expect(getCacheConfig().l2.enabled).toBe(true);
    });

    it('reads custom integer values from env vars', () => {
      process.env.CACHE_L1_TTL = '120';
      process.env.CACHE_L1_MAX_SIZE = '2000';
      process.env.CACHE_L2_TTL = '3600';
      process.env.REDIS_PORT = '6380';
      process.env.REDIS_DB = '3';

      const config = getCacheConfig();
      expect(config.l1.ttl).toBe(120);
      expect(config.l1.maxSize).toBe(2000);
      expect(config.l2.ttl).toBe(3600);
      expect(config.l2.port).toBe(6380);
      expect(config.l2.db).toBe(3);
    });

    it('omits password when REDIS_PASSWORD is not set', () => {
      expect(getCacheConfig().l2.password).toBeUndefined();
    });

    it('includes password when REDIS_PASSWORD is set', () => {
      process.env.REDIS_PASSWORD = 's3cr3t';
      expect(getCacheConfig().l2.password).toBe('s3cr3t');
    });
  });

  describe('CACHE_CONFIG token', () => {
    it('is a Symbol', () => {
      expect(typeof CACHE_CONFIG).toBe('symbol');
    });

    it('is unique — not equal to another Symbol with the same description', () => {
      expect(CACHE_CONFIG).not.toBe(Symbol('CACHE_CONFIG'));
    });
  });
});
