import { Injectable, Logger } from "@nestjs/common";

interface TokenBucket {
  tokens: number;
  lastRefill: number;
}

@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);
  private readonly buckets = new Map<string, TokenBucket>();
  private readonly maxTokens = 50;
  private readonly refillRate = 50;

  async acquireToken(accountKey: string): Promise<void> {
    const now = Date.now();
    let bucket = this.buckets.get(accountKey);

    if (!bucket) {
      bucket = { tokens: this.maxTokens, lastRefill: now };
      this.buckets.set(accountKey, bucket);
    }

    const elapsed = (now - bucket.lastRefill) / 1000;
    bucket.tokens = Math.min(this.maxTokens, bucket.tokens + elapsed * this.refillRate);
    bucket.lastRefill = now;

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return;
    }

    const waitMs = ((1 - bucket.tokens) / this.refillRate) * 1000;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    bucket.tokens = 0;
  }
}
