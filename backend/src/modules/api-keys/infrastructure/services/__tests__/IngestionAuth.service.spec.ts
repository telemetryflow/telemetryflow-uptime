import {
  IngestionAuthService,
  IngestionAuthError,
} from "../IngestionAuth.service";
import { ApiKey } from "../../../domain/aggregates/ApiKey";

const VALID_KEY_ID = `tfk_${"a".repeat(32)}`;
const VALID_KEY_SECRET = `tfs_${"b".repeat(32)}`;

function makeApiKey(
  overrides: Partial<{
    apiKeyId: string;
    isActive: boolean;
    revokedAt: Date | undefined;
    expiresAt: Date | undefined;
    encryptKey: string | undefined;
    validateKey: (raw: string) => boolean;
  }> = {},
): Partial<ApiKey> {
  return {
    getId: () => ({ getValue: () => "key-uuid-1" }) as any,
    getApiKeyId: () => overrides.apiKeyId ?? VALID_KEY_ID,
    getIsActive: () => overrides.isActive ?? true,
    getRevokedAt: () => overrides.revokedAt ?? undefined,
    getExpiresAt: () => overrides.expiresAt ?? undefined,
    getEncryptKey: () => overrides.encryptKey ?? undefined,
    getOrganizationId: () => "org-1",
    getWorkspaceId: () => undefined,
    getPermissions: () => ["*"],
    getScopes: () => [],
    getRateLimit: () => undefined,
    validateKey: overrides.validateKey ?? ((raw: string) => raw === VALID_KEY_SECRET),
  } as Partial<ApiKey>;
}

function makeService(
  apiKey: Partial<ApiKey> | null,
  rateAllowed = true,
) {
  const repo = {
    findByKeyHash: jest.fn().mockResolvedValue(apiKey),
    updateLastUsed: jest.fn().mockResolvedValue(undefined),
  };
  const enc = { decrypt: jest.fn().mockReturnValue("enc") };
  const rateLimiter = {
    check: jest.fn().mockResolvedValue({
      allowed: rateAllowed,
      remaining: rateAllowed ? 99 : 0,
      limit: 100,
      resetAt: 0,
    }),
  };
  return {
    service: new IngestionAuthService(
      repo as any,
      enc as any,
      rateLimiter as any,
    ),
    repo,
    rateLimiter,
  };
}

const collectorCreds = (secret = VALID_KEY_SECRET) => ({
  keyId: VALID_KEY_ID,
  keySecret: secret,
  encryptionKey: null,
  skipEncryptionCheck: true,
  clientIp: "1.2.3.4",
});

describe("IngestionAuthService", () => {
  it("authenticates a valid collector-scheme credential and resolves org from the key", async () => {
    const { service, repo } = makeService(makeApiKey());
    const result = await service.authenticate(collectorCreds());
    expect(result.apiKey.organizationId).toBe("org-1");
    expect(result.apiKey.id).toBe("key-uuid-1");
    expect(result.rateLimit.allowed).toBe(true);
    expect(repo.findByKeyHash).toHaveBeenCalledWith(
      ApiKey.hashSecret(VALID_KEY_SECRET),
    );
  });

  it("records usage fire-and-forget after success", async () => {
    const { service, repo } = makeService(makeApiKey());
    await service.authenticate(collectorCreds());
    await Promise.resolve();
    expect(repo.updateLastUsed).toHaveBeenCalledWith("key-uuid-1", "1.2.3.4");
  });

  it("throws invalid_format for a bad keyId", async () => {
    const { service } = makeService(makeApiKey());
    await expect(
      service.authenticate({ ...collectorCreds(), keyId: "bad" }),
    ).rejects.toMatchObject({ reason: "invalid_format" });
  });

  it("throws key_not_found when the hash is unknown", async () => {
    const { service } = makeService(null);
    await expect(service.authenticate(collectorCreds())).rejects.toMatchObject({
      reason: "key_not_found",
    });
  });

  it("throws key_id_mismatch when stored keyId differs", async () => {
    const { service } = makeService(
      makeApiKey({ apiKeyId: `tfk_${"z".repeat(32)}` }),
    );
    await expect(service.authenticate(collectorCreds())).rejects.toMatchObject({
      reason: "key_id_mismatch",
    });
  });

  it("throws secret_mismatch when validateKey rejects the secret", async () => {
    const { service } = makeService(
      makeApiKey({ validateKey: () => false }),
    );
    await expect(service.authenticate(collectorCreds())).rejects.toMatchObject({
      reason: "secret_mismatch",
    });
  });

  it("throws key_inactive / key_revoked / key_expired", async () => {
    await expect(
      makeService(makeApiKey({ isActive: false })).service.authenticate(
        collectorCreds(),
      ),
    ).rejects.toMatchObject({ reason: "key_inactive" });
    await expect(
      makeService(makeApiKey({ revokedAt: new Date() })).service.authenticate(
        collectorCreds(),
      ),
    ).rejects.toMatchObject({ reason: "key_revoked" });
    await expect(
      makeService(
        makeApiKey({ expiresAt: new Date(Date.now() - 1000) }),
      ).service.authenticate(collectorCreds()),
    ).rejects.toMatchObject({ reason: "key_expired" });
  });

  it("throws rate_limit (with the rate result attached) when over limit", async () => {
    const { service } = makeService(makeApiKey(), false);
    await expect(service.authenticate(collectorCreds())).rejects.toMatchObject({
      reason: "rate_limit",
    });
    const err = await service
      .authenticate(collectorCreds())
      .catch((e) => e as IngestionAuthError);
    expect(err).toBeInstanceOf(IngestionAuthError);
    expect((err as IngestionAuthError).rateLimit?.allowed).toBe(false);
  });
});
