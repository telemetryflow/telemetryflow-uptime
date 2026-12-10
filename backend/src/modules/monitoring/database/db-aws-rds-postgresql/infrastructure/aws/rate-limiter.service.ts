import { Injectable, Logger } from "@nestjs/common";

interface TokenBucket {
  tokens: number;
  lastRefillAt: number;
}

@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);

  private readonly buckets = new Map<string, TokenBucket>();

  /** Maximum tokens per bucket */
  private readonly capacity = 50;

  /** Token refill rate per second */
  private readonly refillRate = 50;

  /**
   * Acquire a single token for the given account key.
   * Blocks (with a small sleep) if no tokens are available.
   */
  async acquireToken(accountKey: string): Promise<void> {
    const bucket = this.getOrCreateBucket(accountKey);
    this.refill(bucket);

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return;
    }

    // Wait and retry
    const waitMs = Math.ceil(1000 / this.refillRate);
    this.logger.debug(
      `Rate limit reached for ${accountKey}, waiting ${waitMs}ms`,
    );
    await new Promise((resolve) => setTimeout(resolve, waitMs));

    this.refill(bucket);
    bucket.tokens -= 1;
  }

  /**
   * Acquire multiple tokens at once.
   */
  async acquireTokens(accountKey: string, count: number): Promise<void> {
    for (let i = 0; i < count; i++) {
      await this.acquireToken(accountKey);
    }
  }

  /**
   * Get current token count for an account (useful for diagnostics).
   */
  getAvailableTokens(accountKey: string): number {
    const bucket = this.getOrCreateBucket(accountKey);
    this.refill(bucket);
    return Math.floor(bucket.tokens);
  }

  /**
   * Reset the rate limiter for a specific account.
   */
  reset(accountKey: string): void {
    this.buckets.delete(accountKey);
  }

  /**
   * Reset all rate limiters.
   */
  resetAll(): void {
    this.buckets.clear();
  }

  private getOrCreateBucket(accountKey: string): TokenBucket {
    let bucket = this.buckets.get(accountKey);
    if (!bucket) {
      bucket = {
        tokens: this.capacity,
        lastRefillAt: Date.now(),
      };
      this.buckets.set(accountKey, bucket);
    }
    return bucket;
  }

  private refill(bucket: TokenBucket): void {
    const now = Date.now();
    const elapsedMs = now - bucket.lastRefillAt;
    const tokensToAdd = (elapsedMs / 1000) * this.refillRate;

    if (tokensToAdd > 0) {
      bucket.tokens = Math.min(this.capacity, bucket.tokens + tokensToAdd);
      bucket.lastRefillAt = now;
    }
  }
}
