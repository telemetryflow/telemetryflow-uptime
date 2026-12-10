/**
 * An identity provider is configured by one organization. What it asserts must
 * never reach an account outside that organization, grant a privileged role, or
 * skip the account's own protections.
 */
import { UnauthorizedException } from "@nestjs/common";
import { SsoService } from "../sso.service";
import { OAuthCallbackHandler } from "../../auth/application/handlers/OAuthCallback.handler";
import { OAuthLoginHandler } from "../../auth/application/handlers/OAuthLogin.handler";

const provider = {
  id: "provider-1",
  organizationId: "org-1",
  providerType: "oidc",
  providerName: "idp",
  allowedDomains: [] as string[],
  autoCreateUsers: true,
  defaultRoleId: null as string | null,
};

const profile = {
  externalId: "ext-1",
  email: "a@example.test",
  emailVerified: true,
};

const account = {
  id: "user-1",
  email: "a@example.test",
  organization_id: "org-1",
  isActive: true,
};

const build = (
  options: { user?: unknown; connection?: unknown; role?: unknown } = {},
) => {
  const userRepository = {
    findOne: jest.fn().mockResolvedValue(options.user ?? null),
    create: jest.fn((data) => data),
    save: jest.fn(async (data) => ({ id: "new-user", ...data })),
  };
  const connectionRepository = {
    findOne: jest.fn().mockResolvedValue(options.connection ?? null),
    create: jest.fn((data) => data),
    save: jest.fn(),
  };
  const userRoleRepository = {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((data) => data),
    save: jest.fn(),
  };
  const jwtService = { sign: jest.fn() };
  const service: any = new (SsoService as any)(
    { findOne: jest.fn().mockResolvedValue(provider) },
    connectionRepository,
    userRepository,
    userRoleRepository,
    {},
    jwtService,
    { get: jest.fn() },
    { findOne: jest.fn().mockResolvedValue(options.role ?? null) },
  );
  return {
    service,
    userRepository,
    connectionRepository,
    userRoleRepository,
    jwtService,
  };
};

describe("SSO account binding", () => {
  it.each([["externalId"], ["email"]])(
    "refuses a profile without %s",
    async (field) => {
      const { service, userRepository, connectionRepository } = build({
        user: account,
      });

      await expect(
        service.findOrCreateUser(provider, { ...profile, [field]: undefined }),
      ).rejects.toThrow(UnauthorizedException);
      expect(userRepository.findOne).not.toHaveBeenCalled();
      expect(connectionRepository.findOne).not.toHaveBeenCalled();
    },
  );

  it.each([[false], ["false"], [undefined]])(
    "does not link or create an account when email_verified is %p",
    async (emailVerified) => {
      for (const user of [account, null]) {
        const { service, userRepository } = build({ user });

        await expect(
          service.findOrCreateUser(provider, { ...profile, emailVerified }),
        ).rejects.toThrow(UnauthorizedException);
        expect(userRepository.save).not.toHaveBeenCalled();
      }
    },
  );

  it.each([
    ["email", {}],
    ["existing connection", { connection: { userId: "user-1" } }],
  ])(
    "refuses an account of another organization matched by %s",
    async (_name, extra) => {
      const { service } = build({
        user: { ...account, organization_id: "org-2" },
        ...extra,
      });

      await expect(
        service.findOrCreateUser(provider, profile),
      ).rejects.toThrow(UnauthorizedException);
    },
  );

  it.each([
    ["Super Administrator", { name: "Super Administrator", is_system: true }, 0],
    ["Administrator", { name: "Administrator", is_system: true }, 0],
    ["a custom role", { name: "Ops", is_system: false }, 0],
    ["Viewer", { name: "Viewer", is_system: true }, 1],
  ])("default role %s is assigned %#", async (_name, role, assignments) => {
    const { service, userRoleRepository } = build({ role });

    await service.findOrCreateUser(
      { ...provider, defaultRoleId: "role-1" },
      profile,
    );

    expect(userRoleRepository.save).toHaveBeenCalledTimes(assignments);
  });

  it.each([
    ["has MFA enabled", { mfa_enabled: true }],
    ["is locked", { lockedUntil: new Date(Date.now() + 60_000) }],
    ["is deactivated", { isActive: false }],
  ])("issues no token when the account %s", async (_name, state) => {
    const { service, jwtService } = build({
      user: { ...account, ...state },
    });
    service.pendingAuths.set("state", {
      providerId: provider.id,
      createdAt: new Date(),
    });
    service.createSsoProvider = () => ({
      handleCallback: async () => ({ success: true, user: profile }),
    });

    await expect(service.handleCallback("code", "state")).rejects.toThrow(
      UnauthorizedException,
    );
    expect(jwtService.sign).not.toHaveBeenCalled();
  });
});

describe("OAuth sign-in", () => {
  afterEach(() => jest.restoreAllMocks());

  it("does not skip MFA", async () => {
    jest
      .spyOn(OAuthLoginHandler, "validateState")
      .mockReturnValue({ provider: "google" } as any);
    const sessionService = { createSession: jest.fn() };
    const handler = Object.create(OAuthCallbackHandler.prototype);
    Object.assign(handler, {
      oauthConfigs: { google: { clientId: "id", clientSecret: "secret" } },
      exchangeCodeForToken: jest.fn().mockResolvedValue("t"),
      fetchUserProfile: jest.fn().mockResolvedValue(profile),
      findOrCreateUser: jest
        .fn()
        .mockResolvedValue({ ...account, mfa_enabled: true }),
      deviceService: { generateFingerprint: jest.fn() },
      sessionService,
    });

    await expect(
      handler.execute({ code: "c", state: "s", userAgent: "" }),
    ).rejects.toThrow(UnauthorizedException);
    expect(sessionService.createSession).not.toHaveBeenCalled();
  });
});
