import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  HttpException,
  HttpStatus,
  Inject,
  Logger,
} from "@nestjs/common";
import { Request, Response } from "express";
import { API_KEY_REPOSITORY, IApiKeyRepository } from "../domain";
import {
  ApiKeyEncryptionService,
  API_KEY_ENCRYPTION_SERVICE,
} from "../infrastructure/services/ApiKeyEncryption.service";
import {
  IngestionRateLimiterService,
  INGESTION_RATE_LIMITER_SERVICE,
} from "../infrastructure/services/IngestionRateLimiter.service";
import {
  IngestionAuthService,
  IngestionAuthError,
  IngestionCredentials,
} from "../infrastructure/services/IngestionAuth.service";
import { AuthenticationGuard } from "@/shared/security/route-security";
import { clientIp } from "@/shared/security/client-ip";

export const TFO_ENCRYPTION_KEY_HEADER = "x-telemetryflow-encryption-key";
export const TFO_KEY_ID_HEADER = "x-telemetryflow-key-id";
export const TFO_KEY_SECRET_HEADER = "x-telemetryflow-key-secret";

export interface IngestionAuthenticatedRequest extends Request {
  apiKey: {
    id: string;
    organizationId: string;
    workspaceId?: string;
    permissions: string[];
    scopes: string[];
  };
}

/**
 * IngestionAuthGuard
 *
 * HTTP transport adapter over the shared {@link IngestionAuthService}. It
 * extracts credentials from either auth scheme and maps the service's
 * transport-agnostic result/errors onto HTTP (401 / 429 + rate-limit headers).
 * ALL credential validation, org resolution, secret verification and rate
 * limiting live in IngestionAuthService so the HTTP and gRPC paths share one
 * implementation.
 *
 * Supports two authentication schemes:
 *
 * 1. Basic Auth (agents/services):
 *      Authorization: Basic <base64(keyId:keySecret)>
 *      x-telemetryflow-encryption-key — per-key encryption key
 *
 * 2. Custom headers (TFO Collector / tfoexporter):
 *      X-TelemetryFlow-Key-ID: tfk_...
 *      X-TelemetryFlow-Key-Secret: tfs_...
 *      (encryption key validation skipped — collector does not carry it)
 *
 * On success, attaches `req.apiKey` with the resolved organizationId (from the
 * validated key record — never from a header).
 */
@AuthenticationGuard()
@Injectable()
export class IngestionAuthGuard implements CanActivate {
  private readonly logger = new Logger(IngestionAuthGuard.name);
  private readonly authService: IngestionAuthService;

  constructor(
    @Inject(API_KEY_REPOSITORY)
    apiKeyRepository: IApiKeyRepository,
    @Inject(API_KEY_ENCRYPTION_SERVICE)
    encryptionService: ApiKeyEncryptionService,
    @Inject(INGESTION_RATE_LIMITER_SERVICE)
    rateLimiter: IngestionRateLimiterService,
  ) {
    // Compose the shared authenticator from the injected collaborators. Keeping
    // the 3-arg constructor preserves the guard's existing DI + test surface
    // while the actual auth logic is the SAME code the gRPC guard runs.
    this.authService = new IngestionAuthService(
      apiKeyRepository,
      encryptionService,
      rateLimiter,
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const ip = clientIp(request);

    const creds = this.parseCredentials(request, ip);

    try {
      const { apiKey, rateLimit } = await this.authService.authenticate(creds);

      response.setHeader("X-RateLimit-Limit", String(rateLimit.limit));
      response.setHeader("X-RateLimit-Remaining", String(rateLimit.remaining));
      response.setHeader("X-RateLimit-Reset", String(rateLimit.resetAt));

      (request as IngestionAuthenticatedRequest).apiKey = apiKey;
      return true;
    } catch (err) {
      if (err instanceof IngestionAuthError) {
        if (err.reason === "rate_limit" && err.rateLimit) {
          response.setHeader("X-RateLimit-Limit", String(err.rateLimit.limit));
          response.setHeader("X-RateLimit-Remaining", String(err.rateLimit.remaining));
          response.setHeader("X-RateLimit-Reset", String(err.rateLimit.resetAt));
          response.setHeader(
            "Retry-After",
            String(err.rateLimit.resetAt - Math.floor(Date.now() / 1000)),
          );
          throw new HttpException(
            "Rate limit exceeded",
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        throw new UnauthorizedException(err.message);
      }
      throw err;
    }
  }

  /**
   * Extract raw credentials from the HTTP request. Throws 401 for transport-
   * level problems (missing/malformed headers); downstream validation of the
   * credential VALUES is the shared service's job.
   */
  private parseCredentials(
    request: Request,
    clientIp: string,
  ): IngestionCredentials {
    const authHeader = request.headers["authorization"];
    const customKeyId = this.getHeader(request, TFO_KEY_ID_HEADER);
    const customKeySecret = this.getHeader(request, TFO_KEY_SECRET_HEADER);

    if (customKeyId && customKeySecret) {
      // Scheme 2: TFO Collector custom headers
      return {
        keyId: customKeyId,
        keySecret: customKeySecret,
        encryptionKey: null,
        skipEncryptionCheck: true,
        clientIp,
      };
    }

    if (authHeader?.startsWith("Basic ")) {
      // Scheme 1: HTTP Basic Auth
      let keyId: string;
      let keySecret: string;
      try {
        const base64 = authHeader.slice(6);
        const decoded = Buffer.from(base64, "base64").toString("utf8");
        const colonIdx = decoded.indexOf(":");
        if (colonIdx === -1) {
          this.warn("invalid_format", clientIp);
          throw new UnauthorizedException(
            "Invalid Basic Auth format — missing ':' separator",
          );
        }
        keyId = decoded.slice(0, colonIdx);
        keySecret = decoded.slice(colonIdx + 1);
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        this.warn("invalid_format", clientIp);
        throw new UnauthorizedException("Malformed Basic Auth credentials");
      }

      const encryptionKey = this.getHeader(request, TFO_ENCRYPTION_KEY_HEADER);
      if (!encryptionKey) {
        this.warn("missing_auth_header", clientIp);
        throw new UnauthorizedException(
          `Missing required header: ${TFO_ENCRYPTION_KEY_HEADER}`,
        );
      }

      return {
        keyId,
        keySecret,
        encryptionKey,
        skipEncryptionCheck: false,
        clientIp,
      };
    }

    this.warn("missing_auth_header", clientIp);
    throw new UnauthorizedException(
      "Missing credentials — provide Authorization: Basic or X-TelemetryFlow-Key-ID/Secret headers",
    );
  }

  private warn(reason: string, clientIp: string): void {
    this.logger.warn(`Auth failure: ${reason} | ip=${clientIp}`);
  }

  private getHeader(request: Request, name: string): string | null {
    const value = request.headers[name];
    return typeof value === "string" ? value : null;
  }
}
