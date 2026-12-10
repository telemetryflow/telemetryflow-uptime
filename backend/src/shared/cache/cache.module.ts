/**
 * CacheModule (Global)
 *
 * Registers the dual-layer cache stack and exports CacheService for the
 * entire application.
 *
 * L2 backend selection (default: Valkey):
 *   CACHE_L2_PROVIDER=valkey   → ValkeyCacheProvider (default)
 *   CACHE_L2_PROVIDER=redis    → RedisCacheProvider  (optional / fallback)
 */

import { Global, Module } from '@nestjs/common';
import { CacheService, L2_CACHE_PROVIDER } from './cache.service';
import { CacheAdminController } from './cache-admin.controller';
import { MemoryCacheProvider } from './providers/memory-cache.provider';
import { RedisCacheProvider } from './providers/redis-cache.provider';
import { ValkeyCacheProvider } from './providers/valkey-cache.provider';
import { CACHE_SERVICE } from './interfaces/cache.interface';
import { CACHE_CONFIG, getCacheConfig } from './cache.config';

// Valkey is the default L2 cache. Redis remains available as an optional
// backend — set CACHE_L2_PROVIDER=redis to opt in.
const l2ProviderClass =
  process.env.CACHE_L2_PROVIDER === 'redis'
    ? RedisCacheProvider
    : ValkeyCacheProvider;

@Global()
@Module({
  controllers: [CacheAdminController],
  providers: [
    // ── L1 ────────────────────────────────────────────────────────────────────
    MemoryCacheProvider,

    // ── L2 (Redis or Valkey, resolved at startup) ─────────────────────────────
    {
      provide: L2_CACHE_PROVIDER,
      useClass: l2ProviderClass,
    },

    // ── Orchestrating service ─────────────────────────────────────────────────
    CacheService,

    // ── Token alias for injection by interface ────────────────────────────────
    {
      provide: CACHE_SERVICE,
      useExisting: CacheService,
    },

    // ── Legacy config token (kept for backward compatibility) ─────────────────
    {
      provide: CACHE_CONFIG,
      useFactory: getCacheConfig,
    },
  ],
  exports: [CacheService, CACHE_SERVICE],
})
export class CacheModule {}
