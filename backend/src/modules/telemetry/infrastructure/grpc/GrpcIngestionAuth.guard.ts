import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Logger,
} from "@nestjs/common";
import { RpcException } from "@nestjs/microservices";
import { status as GrpcStatus, Metadata } from "@grpc/grpc-js";
import {
  IngestionAuthService,
  IngestionAuthError,
  AuthenticatedApiKey,
} from "@/modules/api-keys/infrastructure/services/IngestionAuth.service";
import { AuthenticationGuard } from "@/shared/security/route-security";

// gRPC lowercases metadata keys — mirror the HTTP custom-header scheme.
export const GRPC_KEY_ID_METADATA = "x-telemetryflow-key-id";
export const GRPC_KEY_SECRET_METADATA = "x-telemetryflow-key-secret";

/** Shape attached to the gRPC call object after successful authentication. */
export interface GrpcAuthenticatedCall {
  tfoAuth?: AuthenticatedApiKey;
}

/**
 * GrpcIngestionAuthGuard
 *
 * gRPC transport adapter over the shared {@link IngestionAuthService}. Runs
 * BEFORE any OTLP Export handler: it reads the API-key credentials from gRPC
 * metadata (`x-telemetryflow-key-id` / `x-telemetryflow-key-secret`), runs the
 * SAME keyed-HMAC validation + per-key rate limiting + org-from-key resolution
 * as the HTTP `IngestionAuthGuard`, and rejects unauthenticated/over-limit
 * calls with the proper gRPC status (UNAUTHENTICATED / RESOURCE_EXHAUSTED).
 *
 * On success the resolved API-key context is stashed on the gRPC call object
 * (`call.tfoAuth`) so handlers can read the authenticated organizationId
 * without re-authenticating — the org is NEVER taken from the request payload.
 */
@AuthenticationGuard()
@Injectable()
export class GrpcIngestionAuthGuard implements CanActivate {
  private readonly logger = new Logger(GrpcIngestionAuthGuard.name);

  constructor(private readonly authService: IngestionAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const metadata = context.switchToRpc().getContext<Metadata>();
    // gRPC handler args are (data, metadata, call); the call carries the peer
    // and is where we stash the resolved auth context for the handler.
    const call = context.getArgByIndex(2) as GrpcAuthenticatedCall & {
      getPeer?: () => string;
    };

    const keyId = this.getMetadataValue(metadata, GRPC_KEY_ID_METADATA);
    const keySecret = this.getMetadataValue(metadata, GRPC_KEY_SECRET_METADATA);
    const clientIp = this.getPeerIp(call);

    if (!keyId || !keySecret) {
      this.logger.warn(`gRPC auth failure: missing_metadata | ip=${clientIp}`);
      throw new RpcException({
        code: GrpcStatus.UNAUTHENTICATED,
        message:
          "Missing credentials — provide x-telemetryflow-key-id and x-telemetryflow-key-secret metadata",
      });
    }

    try {
      const { apiKey } = await this.authService.authenticate({
        keyId,
        keySecret,
        encryptionKey: null,
        skipEncryptionCheck: true,
        clientIp,
      });

      // Stash the resolved context for the Export handler (anti-IDOR: org comes
      // from the key, never the request payload).
      if (call) {
        call.tfoAuth = apiKey;
      }
      return true;
    } catch (err) {
      if (err instanceof IngestionAuthError) {
        if (err.reason === "rate_limit") {
          throw new RpcException({
            code: GrpcStatus.RESOURCE_EXHAUSTED,
            message: "Rate limit exceeded",
          });
        }
        throw new RpcException({
          code: GrpcStatus.UNAUTHENTICATED,
          message: "Invalid API key credentials",
        });
      }
      throw err;
    }
  }

  private getMetadataValue(
    metadata: Metadata | undefined,
    key: string,
  ): string | null {
    if (!metadata) return null;
    const values = metadata.get(key);
    if (!values || values.length === 0) return null;
    const first = values[0];
    return typeof first === "string" ? first : first.toString("utf8");
  }

  private getPeerIp(call: { getPeer?: () => string } | undefined): string {
    try {
      const peer = call?.getPeer?.() || "";
      // e.g. "ipv4:203.0.113.1:54321" / "ipv6:[::1]:1234" → extract host
      const m = peer.match(/^ipv[46]:(\[.*\]|[^:]+)/i);
      if (m) return m[1].replace(/^\[|\]$/g, "");
      return peer || "unknown";
    } catch {
      return "unknown";
    }
  }
}
