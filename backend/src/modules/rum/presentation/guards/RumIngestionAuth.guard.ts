import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';
import {
  RumRateLimiter,
  RUM_RATE_LIMITER_SERVICE,
} from '../services/RumRateLimiter.service';
import { AuthenticationGuard } from "@/shared/security/route-security";

/** Header carrying the RUM public key (alternative to the ?tfo_rum query param). */
export const TFO_RUM_KEY_HEADER = 'x-tfo-rum-key';
export const TFO_RUM_QUERY_PARAM = 'tfo_rum';

const PUBLIC_KEY_PREFIX = 'tfo_rum_pk_';
const PUBLIC_KEY_RE = /^tfo_rum_pk_[A-Za-z0-9]{8,128}$/;

// Conservative bot/crawler denylist — dropped BEFORE any ClickHouse write so
// automated traffic never pollutes real-user metrics. Substring match, case-insensitive.
const BOT_UA_RE =
  /(bot|crawl|spider|slurp|bingpreview|headless|phantomjs|puppeteer|playwright|selenium|lighthouse|pingdom|gtmetrix|pagespeed|curl|wget|python-requests|axios\/|go-http-client|monitoring)/i;

/**
 * The request context attached by the RUM ingestion guard once a beacon is
 * authenticated. The organization id ALWAYS comes from the resolved RUM app —
 * never from the request body, query, or a header.
 */
export interface RumAuthenticatedRequest extends Request {
  rumAuth: {
    appId: string;
    organizationId: string;
    /** Head-sampling rate [0..1] configured on the app. */
    samplingRate: number;
    /** The exact allowlist-matched request origin (echoed back for CORS). */
    matchedOrigin: string;
  };
}

/**
 * RumIngestionAuthGuard — the security boundary for the PUBLIC, browser-facing RUM
 * ingestion edge. There is NO JWT and NO secret API key here (by design — the
 * browser cannot keep a secret). Trust is established by:
 *
 *   1. A per-app PUBLIC key (`tfo_rum_pk_…`) presented via `?tfo_rum=` or the
 *      `X-TFO-RUM-Key` header, resolved to an active, non-deleted RumApp.
 *   2. The request `Origin` (falling back to the `Referer` origin) matching the
 *      app's server-side origin allowlist — the REAL security boundary.
 *   3. A bot/crawler User-Agent denylist.
 *   4. A per-app fixed-window rate limit (Redis).
 *
 * A secret API-key path (`Authorization`, `X-TelemetryFlow-Key-*`) is NEVER
 * accepted here (Audy gate). On success the guard attaches `req.rumAuth` and echoes
 * per-request CORS headers (`Access-Control-Allow-Origin` = matched origin, `Vary:
 * Origin`, no credentials).
 */
@AuthenticationGuard()
@Injectable()
export class RumIngestionAuthGuard implements CanActivate {
  private readonly logger = new Logger(RumIngestionAuthGuard.name);

  constructor(
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
    @Inject(RUM_RATE_LIMITER_SERVICE)
    private readonly rateLimiter: RumRateLimiter,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    // --- 1. Reject any secret API-key material outright (Audy gate) ---
    if (
      request.headers['authorization'] ||
      request.headers['x-telemetryflow-key-id'] ||
      request.headers['x-telemetryflow-key-secret']
    ) {
      this.warn('secret_credentials_rejected');
      throw new UnauthorizedException(
        'Secret credentials are not accepted on the RUM ingestion edge',
      );
    }

    // --- 2. Resolve the public key ---
    const publicKey = this.extractPublicKey(request);
    if (!publicKey || !PUBLIC_KEY_RE.test(publicKey)) {
      this.warn('invalid_public_key_format');
      throw new UnauthorizedException('Missing or malformed RUM public key');
    }

    const app = await this.rumAppRepository.findByPublicKey(publicKey);
    if (!app || app.isDeleted() || !app.getIsActive()) {
      this.warn('app_not_found_or_inactive');
      throw new UnauthorizedException('Invalid or inactive RUM public key');
    }

    // --- 3. Enforce the origin allowlist (the real security boundary) ---
    const origin = this.resolveOrigin(request);
    if (!origin) {
      this.warn('missing_origin');
      throw new ForbiddenException('Origin header is required for RUM ingestion');
    }
    if (!app.acceptsOrigin(origin)) {
      this.warn(`origin_not_allowed origin=${origin}`);
      throw new ForbiddenException('Origin is not allowed for this RUM app');
    }

    // --- 4. Bot / crawler denylist ---
    const userAgent = this.getHeader(request, 'user-agent') ?? '';
    if (!userAgent || BOT_UA_RE.test(userAgent)) {
      this.warn('bot_user_agent_rejected');
      throw new ForbiddenException('Automated clients are not accepted');
    }

    // --- 5. Per-app rate limit ---
    const appId = app.getId().getValue();
    const rate = await this.rateLimiter.check(appId);
    response.setHeader('X-RateLimit-Limit', String(rate.limit));
    response.setHeader('X-RateLimit-Remaining', String(rate.remaining));
    response.setHeader('X-RateLimit-Reset', String(rate.resetAt));
    if (!rate.allowed) {
      response.setHeader(
        'Retry-After',
        String(Math.max(1, rate.resetAt - Math.floor(Date.now() / 1000))),
      );
      throw new HttpException('Rate limit exceeded', HttpStatus.TOO_MANY_REQUESTS);
    }

    // --- 6. Per-request CORS (no credentials; echo the matched origin only) ---
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');

    // --- 7. Attach the trusted context (org derived from the app, never the body) ---
    (request as RumAuthenticatedRequest).rumAuth = {
      appId,
      organizationId: app.getOrganizationId(),
      samplingRate: app.getSamplingHeadRate(),
      matchedOrigin: origin,
    };

    return true;
  }

  private extractPublicKey(request: Request): string | null {
    const headerKey = this.getHeader(request, TFO_RUM_KEY_HEADER);
    if (headerKey) return headerKey.trim();
    const queryKey = (request.query?.[TFO_RUM_QUERY_PARAM] ?? '') as unknown;
    if (typeof queryKey === 'string' && queryKey.length > 0) {
      return queryKey.trim();
    }
    return null;
  }

  /** The request origin: prefer the Origin header, else derive from Referer. */
  private resolveOrigin(request: Request): string | null {
    const origin = this.getHeader(request, 'origin');
    if (origin && origin !== 'null') return origin;
    const referer = this.getHeader(request, 'referer');
    if (referer) {
      try {
        const u = new URL(referer);
        return `${u.protocol}//${u.host}`;
      } catch {
        return null;
      }
    }
    return null;
  }

  private getHeader(request: Request, name: string): string | null {
    const value = request.headers[name];
    if (Array.isArray(value)) return value[0] ?? null;
    return typeof value === 'string' ? value : null;
  }

  private warn(reason: string): void {
    this.logger.warn(`RUM ingest auth failure: ${reason}`);
  }
}

// Re-exported for callers that only need to know the accepted key prefix.
export const RUM_PUBLIC_KEY_PREFIX = PUBLIC_KEY_PREFIX;
