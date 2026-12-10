import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { RateLimiterService } from "@/modules/auth/services/rate-limiter.service";
import { IngestionAuthenticatedRequest } from "@/modules/api-keys/guards/IngestionAuth.guard";
import {
  FLARE_INGEST_LIMIT,
  FLARE_INGEST_WINDOW_MS,
} from "../domain/constants";

/**
 * Per-organization flare-ingest throttle, enforced as a GUARD so it fires BEFORE
 * the multipart interceptor (multer) buffers the body. If the check ran inside
 * the handler, multer would already have buffered up to 64 MiB into memory for
 * every concurrent request before any were rejected — a leaked key could spike
 * the heap. Guards run before interceptors, so an over-limit request is refused
 * (429) before a single byte of the archive is read.
 *
 * Ordered AFTER IngestionAuthGuard so `req.apiKey.organizationId` is populated.
 */
@Injectable()
export class FlareRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimiter: RateLimiterService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<IngestionAuthenticatedRequest>();
    const organizationId = req.apiKey?.organizationId;
    if (organizationId) {
      // Throws RateLimitError (429 + Retry-After) when the window is exceeded.
      await this.rateLimiter.checkRateLimit(
        `irm-flare-ingest:${organizationId}`,
        FLARE_INGEST_LIMIT,
        FLARE_INGEST_WINDOW_MS,
      );
    }
    return true;
  }
}
