/**
 * Cache Configuration
 * Defines configuration for L1 (in-memory) and L2 (Valkey, with Redis as an
 * optional fallback) cache layers. The L2 section reads VALKEY_* env vars first
 * and falls back to the REDIS_* equivalents so existing Redis deployments keep
 * working without changes.
 */

export interface CacheConfig {
  /** L1 in-memory cache configuration */
  l1: {
    /** Enable L1 cache */
    enabled: boolean;
    /** TTL in seconds (default: 60) */
    ttl: number;
    /** Maximum number of entries (default: 1000) */
    maxSize: number;
  };
  /** L2 cache configuration (Valkey by default; Redis when CACHE_L2_PROVIDER=redis) */
  l2: {
    /** Enable L2 cache */
    enabled: boolean;
    /** Backend host (VALKEY_HOST → REDIS_HOST → localhost) */
    host: string;
    /** Backend port (VALKEY_PORT → REDIS_PORT → 6379) */
    port: number;
    /** Backend password (VALKEY_PASSWORD → REDIS_PASSWORD) */
    password?: string;
    /** Backend database number (VALKEY_DB → REDIS_DB → 0) */
    db: number;
    /** TTL in seconds (default: 1800 = 30 minutes) */
    ttl: number;
    /** Key prefix for all cache keys */
    keyPrefix: string;
    /** Connection timeout in milliseconds */
    connectTimeout: number;
    /** Command timeout in milliseconds */
    commandTimeout: number;
  };
}

export const getCacheConfig = (): CacheConfig => ({
  l1: {
    enabled: process.env.CACHE_L1_ENABLED !== 'false',
    ttl: parseInt(process.env.CACHE_L1_TTL || '60', 10),
    maxSize: parseInt(process.env.CACHE_L1_MAX_SIZE || '1000', 10),
  },
  l2: {
    enabled:
      process.env.CACHE_L2_ENABLED === 'true' ||
      !!process.env.VALKEY_HOST ||
      !!process.env.REDIS_HOST,
    host: process.env.VALKEY_HOST || process.env.REDIS_HOST || 'localhost',
    port: parseInt(
      process.env.VALKEY_PORT || process.env.REDIS_PORT || '6379',
      10,
    ),
    password:
      process.env.VALKEY_PASSWORD || process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.VALKEY_DB || process.env.REDIS_DB || '0', 10),
    ttl: parseInt(process.env.CACHE_L2_TTL || '1800', 10),
    keyPrefix: process.env.CACHE_KEY_PREFIX || 'tf:cache:',
    connectTimeout: parseInt(
      process.env.VALKEY_CONNECT_TIMEOUT ||
        process.env.REDIS_CONNECT_TIMEOUT ||
        '5000',
      10,
    ),
    commandTimeout: parseInt(
      process.env.VALKEY_COMMAND_TIMEOUT ||
        process.env.REDIS_COMMAND_TIMEOUT ||
        '3000',
      10,
    ),
  },
});

export const CACHE_CONFIG = Symbol('CACHE_CONFIG');
