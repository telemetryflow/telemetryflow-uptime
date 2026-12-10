import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export interface RumRateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Unix timestamp (seconds) when the current window resets. */
  resetAt: number;
}

export const RUM_RATE_LIMITER_SERVICE = Symbol('RUM_RATE_LIMITER_SERVICE');

const WINDOW_SECONDS = 60;
const DEFAULT_BURST = 100; // events/min per app (RUM_RATE_LIMIT_BURST)
const NON_PROD_MULTIPLIER = 10;

/**
 * RumRateLimiter — fixed-window, per-RUM-app rate limiter for the PUBLIC RUM
 * ingestion edge. Redis INCR + EXPIRE (atomic, low latency). Keyed by app id, so
 * one noisy app cannot exhaust another's budget, and the limit applies before any
 * ClickHouse write.
 *
 * Fail-open: Redis errors are caught, logged at WARN, and treated as allowed — a
 * transient cache outage must never drop real telemetry. This mirrors the
 * api-keys IngestionRateLimiterService but stays self-contained to the RUM module.
 */
@Injectable()
export class RumRateLimiter implements OnModuleDestroy {
  private readonly logger = new Logger(RumRateLimiter.name);
  private readonly redis: Redis;
  private readonly burst: number;

  constructor(private readonly configService: ConfigService) {
    this.burst = this.resolveBurst();
    this.redis = new Redis({
      host:
        this.configService.get<string>('VALKEY_HOST') ||
        this.configService.get<string>('REDIS_HOST') ||
        'localhost',
      port: parseInt(
        this.configService.get<string>('VALKEY_PORT') ||
          this.configService.get<string>('REDIS_PORT') ||
          '6379',
        10,
      ),
      password:
        this.configService.get<string>('VALKEY_PASSWORD') ||
        this.configService.get<string>('REDIS_PASSWORD') ||
        undefined,
      db: parseInt(
        this.configService.get<string>('VALKEY_RATE_LIMIT_DB') ||
          this.configService.get<string>('REDIS_RATE_LIMIT_DB') ||
          '1',
        10,
      ),
      lazyConnect: true,
      enableOfflineQueue: false,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => {});
  }

  /** Check + increment the counter for the given RUM app id. */
  async check(appId: string): Promise<RumRateLimitResult> {
    const limit = this.burst;
    const windowStart =
      Math.floor(Date.now() / 1000 / WINDOW_SECONDS) * WINDOW_SECONDS;
    const resetAt = windowStart + WINDOW_SECONDS;
    const redisKey = `rum_rate_limit:${appId}:${windowStart}`;

    try {
      const count = await this.redis.incr(redisKey);
      if (count === 1) {
        await this.redis.expire(redisKey, WINDOW_SECONDS * 2);
      }
      const remaining = Math.max(0, limit - count);
      return { allowed: count <= limit, limit, remaining, resetAt };
    } catch (err) {
      this.logger.warn(
        `RUM rate limiter Redis error for app ${appId}: ${(err as Error).message} — failing open`,
      );
      return { allowed: true, limit, remaining: limit, resetAt };
    }
  }

  private resolveBurst(): number {
    const configured = parseInt(
      this.configService.get<string>('RUM_RATE_LIMIT_BURST') || '',
      10,
    );
    const base = Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_BURST;
    const env = process.env.NODE_ENV;
    const isProduction = !env || env === 'production';
    return isProduction ? base : base * NON_PROD_MULTIPLIER;
  }
}
