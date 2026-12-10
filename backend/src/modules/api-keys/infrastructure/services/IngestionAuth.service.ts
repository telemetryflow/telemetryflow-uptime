import { Injectable, Inject, Logger } from "@nestjs/common";
import * as crypto from "crypto";
import { API_KEY_REPOSITORY, IApiKeyRepository } from "../../domain";
import { ApiKey } from "../../domain/aggregates/ApiKey";
import {
  ApiKeyEncryptionService,
  API_KEY_ENCRYPTION_SERVICE,
} from "./ApiKeyEncryption.service";
import {
  IngestionRateLimiterService,
  INGESTION_RATE_LIMITER_SERVICE,
  RateLimitResult,
} from "./IngestionRateLimiter.service";

/**
 * Credentials extracted from a transport (HTTP headers or gRPC metadata) and
 * handed to the shared ingestion authenticator. The transport layer is
 * responsible ONLY for extracting these fields; all validation, DB lookup,
 * org resolution, secret verification and rate limiting live here so the HTTP
 * guard and the gRPC guard share ONE auth path (no forked logic).
 */
export interface IngestionCredentials {
  keyId: string;
  keySecret: string;
  /** Per-key encryption key (Basic Auth scheme only). */
  encryptionKey?: string | null;
  /**
   * Collector scheme (custom headers / gRPC metadata) carries no per-key
   * encryption key, so the encryption factor is skipped — but the secret is
   * STILL re-verified against the stored hash (defense-in-depth).
   */
  skipEncryptionCheck: boolean;
  clientIp: string;
}

export interface AuthenticatedApiKey {
  id: string;
  organizationId: string;
  workspaceId?: string;
  permissions: string[];
  scopes: string[];
}

export interface IngestionAuthSuccess {
  apiKey: AuthenticatedApiKey;
  rateLimit: RateLimitResult;
}

export type IngestionAuthFailureReason =
  | "invalid_format"
  | "key_not_found"
  | "key_id_mismatch"
  | "key_inactive"
  | "key_revoked"
  | "key_expired"
  | "secret_mismatch"
  | "encryption_key_mismatch"
  | "decryption_error"
  | "rate_limit";

/**
 * Transport-agnostic authentication failure. Callers map `reason` to their
 * transport's error:
 *   - HTTP guard: `rate_limit` → 429, everything else → 401 Unauthorized.
 *   - gRPC guard: `rate_limit` → RESOURCE_EXHAUSTED (8), else UNAUTHENTICATED (16).
 * `rateLimit` is populated for the `rate_limit` reason so callers can surface
 * the standard rate-limit headers/metadata.
 */
export class IngestionAuthError extends Error {
  constructor(
    public readonly reason: IngestionAuthFailureReason,
    message: string,
    public readonly rateLimit?: RateLimitResult,
  ) {
    super(message);
    this.name = "IngestionAuthError";
  }
}

export const INGESTION_AUTH_SERVICE = Symbol("INGESTION_AUTH_SERVICE");

/**
 * IngestionAuthService — the single, shared ingestion authenticator.
 *
 * Validates API-key credentials using the keyed-HMAC `ApiKey.hashSecret` path,
 * resolves `organizationId` from the stored key record (never from the
 * request — anti-IDOR), verifies the secret factor in constant time, and
 * enforces per-key rate limiting. Used by BOTH the HTTP `IngestionAuthGuard`
 * and the native gRPC `GrpcIngestionAuthGuard`.
 */
@Injectable()
export class IngestionAuthService {
  private readonly logger = new Logger(IngestionAuthService.name);

  constructor(
    @Inject(API_KEY_REPOSITORY)
    private readonly apiKeyRepository: IApiKeyRepository,
    @Inject(API_KEY_ENCRYPTION_SERVICE)
    private readonly encryptionService: ApiKeyEncryptionService,
    @Inject(INGESTION_RATE_LIMITER_SERVICE)
    private readonly rateLimiter: IngestionRateLimiterService,
  ) {}

  /**
   * Authenticate ingestion credentials. Throws `IngestionAuthError` on any
   * failure (including rate-limit exhaustion); returns the resolved API-key
   * context + rate-limit result on success.
   */
  async authenticate(
    creds: IngestionCredentials,
  ): Promise<IngestionAuthSuccess> {
    const { keyId, keySecret, encryptionKey, skipEncryptionCheck, clientIp } =
      creds;

    // --- Validate key formats ---
    if (!this.isValidKeyId(keyId)) {
      this.fail("invalid_format", clientIp, "Invalid keyId format");
    }
    if (!this.isValidKeySecret(keySecret)) {
      this.fail("invalid_format", clientIp, "Invalid keySecret format");
    }

    // --- Hash the secret for DB lookup (keyed HMAC-SHA256, matches storage) ---
    const secretHash = ApiKey.hashSecret(keySecret);
    const apiKey = await this.apiKeyRepository.findByKeyHash(secretHash);

    if (!apiKey) {
      this.fail("key_not_found", clientIp, "Invalid API key credentials");
    }

    // --- Verify keyId matches stored apiKeyId (constant-time) ---
    const storedKeyId = apiKey.getApiKeyId();
    if (!storedKeyId || !this.constantTimeEquals(storedKeyId, keyId)) {
      this.fail("key_id_mismatch", clientIp, "API key ID does not match secret");
    }

    // --- Check active / revoked / expired ---
    if (!apiKey.getIsActive()) {
      this.fail("key_inactive", clientIp, "API key is inactive");
    }
    if (apiKey.getRevokedAt()) {
      this.fail("key_revoked", clientIp, "API key has been revoked");
    }
    const expiresAt = apiKey.getExpiresAt();
    if (expiresAt && expiresAt < new Date()) {
      this.fail("key_expired", clientIp, "API key has expired");
    }

    // --- Secret-factor verification ---
    const storedEncryptKey = apiKey.getEncryptKey();
    if (skipEncryptionCheck) {
      // Collector / gRPC scheme: no per-key encryption key is carried, but the
      // presented secret MUST still match the stored hash (constant-time).
      if (!apiKey.validateKey(keySecret)) {
        this.fail("secret_mismatch", clientIp, "Invalid API key credentials");
      }
    } else if (storedEncryptKey) {
      // Basic Auth scheme: validate the per-key encryption key (constant-time).
      try {
        const decryptedKey = this.encryptionService.decrypt(storedEncryptKey);
        if (
          !encryptionKey ||
          !this.constantTimeEquals(decryptedKey, encryptionKey)
        ) {
          this.fail(
            "encryption_key_mismatch",
            clientIp,
            "Invalid encryption key",
          );
        }
      } catch (err) {
        if (err instanceof IngestionAuthError) throw err;
        this.fail(
          "decryption_error",
          clientIp,
          "Encryption key validation failed",
        );
      }
    }

    // --- Resolve API-key context (organizationId from DB, never from request) ---
    const resolved: AuthenticatedApiKey = {
      id: apiKey.getId().getValue(),
      organizationId: apiKey.getOrganizationId(),
      workspaceId: apiKey.getWorkspaceId(),
      permissions: apiKey.getPermissions(),
      scopes: apiKey.getScopes(),
    };

    // --- Rate limiting (after all auth checks pass) ---
    const rateLimit = await this.rateLimiter.check(
      resolved.id,
      apiKey.getRateLimit(),
    );
    if (!rateLimit.allowed) {
      throw new IngestionAuthError(
        "rate_limit",
        "Rate limit exceeded",
        rateLimit,
      );
    }

    // --- Fire-and-forget usage tracking ---
    this.apiKeyRepository.updateLastUsed(resolved.id, clientIp).catch(() => {});

    return { apiKey: resolved, rateLimit };
  }

  private fail(
    reason: IngestionAuthFailureReason,
    clientIp: string,
    message: string,
  ): never {
    this.logger.warn(`Auth failure: ${reason} | ip=${clientIp}`);
    throw new IngestionAuthError(reason, message);
  }

  /**
   * Constant-time string comparison (length-guarded) so key/secret checks do
   * not leak match position through timing.
   */
  private constantTimeEquals(a: string, b: string): boolean {
    const aBuf = Buffer.from(a, "utf8");
    const bBuf = Buffer.from(b, "utf8");
    if (aBuf.length !== bBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(aBuf, bBuf);
  }

  private isValidKeyId(key: string): boolean {
    return /^tfk_[A-Za-z0-9]{32,64}$/.test(key);
  }

  private isValidKeySecret(key: string): boolean {
    return /^tfs_[A-Za-z0-9]{32,64}$/.test(key);
  }
}
