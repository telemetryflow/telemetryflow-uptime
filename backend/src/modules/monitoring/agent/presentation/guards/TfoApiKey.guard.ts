import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Inject,
  Logger,
} from "@nestjs/common";
import { Request } from "express";
import {
  API_KEY_REPOSITORY,
  IApiKeyRepository,
} from "@/modules/api-keys/domain";
import { ApiKey } from "@/modules/api-keys/domain/aggregates/ApiKey";
import { AuthenticationGuard } from "@/shared/security/route-security";

/**
 * Guard for TelemetryFlow Agent / Collector machine-to-machine authentication.
 *
 * Accepts API keys via (checked in order):
 *   1. X-TelemetryFlow-Key-Secret header (tfs_xxx — TFO-Agent & TFO-Collector)
 *   2. x-api-key header (standard API key)
 *   3. Authorization: ApiKey <tfs_xxx>
 *   4. Authorization: Bearer <tfs_xxx> or Bearer <base64(id:secret)>
 *   5. Authorization: Basic <base64(id:secret)>
 *
 * Validates the key against the api_keys table (SHA-256 hash lookup).
 * Attaches { apiKey } to the request on success.
 */
@AuthenticationGuard()
@Injectable()
export class TfoApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(TfoApiKeyGuard.name);

  constructor(
    @Inject(API_KEY_REPOSITORY)
    private readonly apiKeyRepository: IApiKeyRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const rawKey = this.extractKey(request);

    if (!rawKey) {
      this.logger.warn(
        `No auth token found. Headers received: ${Object.keys(request.headers).join(", ")}`,
      );
      throw new UnauthorizedException("No auth token");
    }

    if (!/^tf[ks]_[A-Za-z0-9]{32,64}$/.test(rawKey)) {
      throw new UnauthorizedException("Invalid API key format");
    }

    // Keyed HMAC-SHA256 (ApiKey.hashSecret) — MUST match how secrets are stored
    // (DefaultApiKeysSeed) and how IngestionAuthGuard looks them up. A bare
    // sha256 digest here never matches the stored HMAC → every agent heartbeat /
    // cluster-register got 401 "Invalid API key" while metric ingestion (which
    // uses ApiKey.hashSecret) succeeded.
    const keyHash = ApiKey.hashSecret(rawKey);
    const apiKey = await this.apiKeyRepository.findByKeyHash(keyHash);

    if (!apiKey) {
      throw new UnauthorizedException("Invalid API key");
    }

    if (!apiKey.getIsActive()) {
      throw new UnauthorizedException("API key is inactive");
    }

    if (apiKey.getRevokedAt()) {
      throw new UnauthorizedException("API key has been revoked");
    }

    const expiresAt = apiKey.getExpiresAt();
    if (expiresAt && expiresAt < new Date()) {
      throw new UnauthorizedException("API key has expired");
    }

    // Attach API key context to request (same shape as ApiKeyGuard)
    (request as any).apiKey = {
      id: apiKey.getId().getValue(),
      organizationId: apiKey.getOrganizationId(),
      workspaceId: apiKey.getWorkspaceId(),
      permissions: apiKey.getPermissions(),
      scopes: apiKey.getScopes(),
      rateLimit: apiKey.getRateLimit(),
    };

    // Also set request.user so PermissionsGuard works
    (request as any).user = {
      permissions: apiKey.getPermissions(),
      organizationId: apiKey.getOrganizationId(),
    };

    return true;
  }

  private extractKey(request: Request): string | null {
    const TFO_KEY_RE = /^tf[ks]_[A-Za-z0-9]{32,64}$/;

    // 1. Known header names (exact match)
    const knownHeaders = [
      "x-telemetryflow-key-secret",
      "x-api-key-secret",
      "x-api-key",
    ];
    for (const name of knownHeaders) {
      const val = request.headers[name];
      if (val && typeof val === "string" && TFO_KEY_RE.test(val)) {
        return val;
      }
    }

    // 2. Authorization header variants
    const authHeader = request.headers.authorization;
    if (authHeader) {
      // ApiKey <key>
      if (authHeader.startsWith("ApiKey ")) {
        return authHeader.substring(7);
      }
      // Bearer <key> (direct TFO key)
      if (authHeader.startsWith("Bearer ")) {
        const token = authHeader.substring(7);
        if (token.startsWith("tf")) {
          return token;
        }
        // Bearer <base64(id:secret)>
        const secret = this.decodeBase64Pair(token);
        if (secret) return secret;
      }
      // Basic <base64(id:secret)>
      if (authHeader.startsWith("Basic ")) {
        const secret = this.decodeBase64Pair(authHeader.substring(6));
        if (secret) return secret;
      }
    }

    // 3. Scan ALL headers for any value matching tfs_/tfk_ pattern
    //    (catches unknown header names from Go agents)
    for (const [name, val] of Object.entries(request.headers)) {
      if (name === "authorization") continue; // already handled
      const str =
        typeof val === "string" ? val : Array.isArray(val) ? val[0] : null;
      if (str && TFO_KEY_RE.test(str)) {
        this.logger.debug(`Found API key in header: ${name}`);
        return str;
      }
    }

    return null;
  }

  private decodeBase64Pair(encoded: string): string | null {
    try {
      const decoded = Buffer.from(encoded, "base64").toString("utf-8");
      const [, secret] = decoded.split(":");
      if (secret?.startsWith("tfs_")) {
        return secret;
      }
    } catch {
      // Not base64
    }
    return null;
  }
}
