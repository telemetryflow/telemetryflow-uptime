import { ExecutionContext } from "@nestjs/common";
import { RpcException } from "@nestjs/microservices";
import { Metadata, status as GrpcStatus } from "@grpc/grpc-js";
import { GrpcIngestionAuthGuard } from "../GrpcIngestionAuth.guard";
import { IngestionAuthError } from "@/modules/api-keys/infrastructure/services/IngestionAuth.service";

const VALID_KEY_ID = `tfk_${"a".repeat(32)}`;
const VALID_KEY_SECRET = `tfs_${"b".repeat(32)}`;

function makeContext(
  metadata: Metadata,
  call: any,
): ExecutionContext {
  return {
    switchToRpc: () => ({
      getContext: () => metadata,
      getData: () => ({}),
    }),
    getArgByIndex: (i: number) => (i === 2 ? call : undefined),
  } as any;
}

function metadataWith(keyId?: string, keySecret?: string): Metadata {
  const md = new Metadata();
  if (keyId) md.set("x-telemetryflow-key-id", keyId);
  if (keySecret) md.set("x-telemetryflow-key-secret", keySecret);
  return md;
}

const fakeCall = () => ({ getPeer: () => "ipv4:203.0.113.5:4100" });

describe("GrpcIngestionAuthGuard", () => {
  it("authenticates valid metadata and stashes the resolved org on the call", async () => {
    const authService = {
      authenticate: jest.fn().mockResolvedValue({
        apiKey: {
          id: "key-uuid-1",
          organizationId: "org-1",
          permissions: ["*"],
          scopes: [],
        },
        rateLimit: { allowed: true, limit: 100, remaining: 99, resetAt: 0 },
      }),
    };
    const guard = new GrpcIngestionAuthGuard(authService as any);
    const call = fakeCall();
    const ctx = makeContext(metadataWith(VALID_KEY_ID, VALID_KEY_SECRET), call);

    const ok = await guard.canActivate(ctx);

    expect(ok).toBe(true);
    expect((call as any).tfoAuth.organizationId).toBe("org-1");
    // Collector scheme: skipEncryptionCheck true, peer IP extracted from getPeer
    expect(authService.authenticate).toHaveBeenCalledWith(
      expect.objectContaining({
        keyId: VALID_KEY_ID,
        keySecret: VALID_KEY_SECRET,
        skipEncryptionCheck: true,
        clientIp: "203.0.113.5",
      }),
    );
  });

  it("rejects missing metadata with UNAUTHENTICATED", async () => {
    const authService = { authenticate: jest.fn() };
    const guard = new GrpcIngestionAuthGuard(authService as any);
    const ctx = makeContext(metadataWith(), fakeCall());

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(RpcException);
    expect(authService.authenticate).not.toHaveBeenCalled();
    const err = await guard.canActivate(ctx).catch((e) => e as RpcException);
    expect((err as RpcException).getError()).toMatchObject({
      code: GrpcStatus.UNAUTHENTICATED,
    });
  });

  it("maps an auth failure to UNAUTHENTICATED", async () => {
    const authService = {
      authenticate: jest
        .fn()
        .mockRejectedValue(
          new IngestionAuthError("key_not_found", "Invalid API key credentials"),
        ),
    };
    const guard = new GrpcIngestionAuthGuard(authService as any);
    const ctx = makeContext(metadataWith(VALID_KEY_ID, VALID_KEY_SECRET), fakeCall());

    const err = await guard.canActivate(ctx).catch((e) => e as RpcException);
    expect(err).toBeInstanceOf(RpcException);
    expect((err as RpcException).getError()).toMatchObject({
      code: GrpcStatus.UNAUTHENTICATED,
    });
  });

  it("maps a rate-limit failure to RESOURCE_EXHAUSTED", async () => {
    const authService = {
      authenticate: jest
        .fn()
        .mockRejectedValue(
          new IngestionAuthError("rate_limit", "Rate limit exceeded", {
            allowed: false,
            limit: 100,
            remaining: 0,
            resetAt: 0,
          }),
        ),
    };
    const guard = new GrpcIngestionAuthGuard(authService as any);
    const ctx = makeContext(metadataWith(VALID_KEY_ID, VALID_KEY_SECRET), fakeCall());

    const err = await guard.canActivate(ctx).catch((e) => e as RpcException);
    expect(err).toBeInstanceOf(RpcException);
    expect((err as RpcException).getError()).toMatchObject({
      code: GrpcStatus.RESOURCE_EXHAUSTED,
    });
  });
});
