/**
 * L2 Valkey Cache Provider
 *
 * Valkey is Redis-protocol compatible, so this provider reuses the
 * ioredis client from RedisCacheProvider.  The only difference is the
 * connection config: it reads VALKEY_* env vars and falls back to the
 * REDIS_* equivalents when Valkey-specific vars are absent.
 *
 * This is the intended future default L2 backend.
 * Set CACHE_L2_PROVIDER=valkey to activate it.
 */

import { Injectable } from '@nestjs/common';
import { RedisCacheProvider } from './redis-cache.provider';

@Injectable()
export class ValkeyCacheProvider extends RedisCacheProvider {
  protected override get redisHost(): string {
    return process.env.VALKEY_HOST ?? process.env.REDIS_HOST ?? 'localhost';
  }

  protected override get redisPort(): number {
    return parseInt(
      process.env.VALKEY_PORT ?? process.env.REDIS_PORT ?? '6379',
      10,
    );
  }

  protected override get redisPassword(): string | undefined {
    return process.env.VALKEY_PASSWORD ?? process.env.REDIS_PASSWORD ?? undefined;
  }

  protected override get redisDb(): number {
    return parseInt(
      process.env.VALKEY_DB ?? process.env.REDIS_DB ?? '0',
      10,
    );
  }
}
