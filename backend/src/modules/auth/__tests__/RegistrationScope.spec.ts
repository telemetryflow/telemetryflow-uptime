/**
 * Self-registration must never let the caller choose where the account lands.
 * Registration is invite-only unless REGISTRATION_MODE=open is set, and the
 * organization comes from the invite alone.
 */
import { ForbiddenException } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { AuthController } from "../auth.controller";
import { OAuthCallbackHandler } from "../application/handlers/OAuthCallback.handler";
import { RegisterDto } from "../dto/register.dto";

const body = {
  username: "newuser",
  email: "new@example.test",
  password: "SecureP@ssw0rd!",
  firstName: "New",
  lastName: "User",
  organizationId: "attacker-org",
  workspaceId: "attacker-workspace",
  tenantId: "attacker-tenant",
};

const invite = {
  id: "invite-1",
  organization_id: "invite-org",
  email: null,
  expires_at: new Date(Date.now() + 60_000),
  used_count: 0,
  max_uses: 1,
};

const build = (storedInvite: unknown = invite, consumed = 1) => {
  const commandBus = { execute: jest.fn().mockResolvedValue({}) };
  const inviteTokenRepository = {
    findOne: jest.fn().mockResolvedValue(storedInvite),
    increment: jest.fn().mockResolvedValue({ affected: consumed }),
    decrement: jest.fn(),
    save: jest.fn(),
  };
  const controller = Object.create(AuthController.prototype);
  Object.assign(controller, {
    commandBus,
    inviteTokenRepository,
    auditService: { logAuth: jest.fn() },
  });
  return {
    controller: controller as AuthController,
    commandBus,
    inviteTokenRepository,
  };
};

const request = { ip: "127.0.0.1", headers: {} };

describe("Registration scope", () => {
  const originalMode = process.env.REGISTRATION_MODE;
  beforeEach(() => delete process.env.REGISTRATION_MODE);
  afterAll(() => {
    if (originalMode === undefined) delete process.env.REGISTRATION_MODE;
    else process.env.REGISTRATION_MODE = originalMode;
  });

  it("requires an invite when REGISTRATION_MODE is unset", async () => {
    const { controller, commandBus } = build();

    await expect(controller.register(body as any, request)).rejects.toThrow(
      ForbiddenException,
    );
    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it("takes the organization from the invite and ignores the body", async () => {
    const { controller, commandBus } = build();

    await controller.register(
      { ...body, inviteToken: "t" } as any,
      request,
    );

    expect(commandBus.execute.mock.calls[0][0]).toMatchObject({
      organizationId: "invite-org",
      workspaceId: undefined,
      tenantId: undefined,
    });
  });

  it("ignores a body organization in open mode too", async () => {
    process.env.REGISTRATION_MODE = "open";
    const { controller, commandBus } = build();

    await controller.register(body as any, request);

    expect(commandBus.execute.mock.calls[0][0]).toMatchObject({
      organizationId: undefined,
      workspaceId: undefined,
      tenantId: undefined,
    });
  });

  it.each([
    ["has no organization", { ...invite, organization_id: null }, 1],
    ["was used up by a concurrent request", invite, 0],
    ["does not exist", null, 1],
  ])("rejects an invite that %s", async (_name, storedInvite, consumed) => {
    const { controller, commandBus } = build(storedInvite, consumed);

    await expect(
      controller.register({ ...body, inviteToken: "t" } as any, request),
    ).rejects.toThrow(ForbiddenException);
    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it("gives the invite back when account creation fails", async () => {
    const { controller, commandBus, inviteTokenRepository } = build();
    commandBus.execute.mockRejectedValue(new Error("Email already registered"));

    await expect(
      controller.register({ ...body, inviteToken: "t" } as any, request),
    ).rejects.toThrow("Email already registered");
    expect(inviteTokenRepository.decrement).toHaveBeenCalledWith(
      { id: "invite-1" },
      "used_count",
      1,
    );
  });

  it("accepts what the register page sends (no regionId)", async () => {
    const dto = plainToInstance(RegisterDto, {
      username: body.username,
      email: body.email,
      password: body.password,
      firstName: body.firstName,
      lastName: body.lastName,
      inviteToken: "t",
    });

    expect(await validate(dto)).toEqual([]);
  });

  describe("OAuth sign-up", () => {
    const buildOAuth = () => {
      const handler = Object.create(OAuthCallbackHandler.prototype);
      handler.userRepository = {
        findOne: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue({ id: "created" }),
        save: jest.fn(),
      };
      handler.commandBus = { execute: jest.fn().mockResolvedValue("created") };
      handler.configService = { get: jest.fn((_k, fallback) => fallback) };
      return handler;
    };

    it("does not create accounts unless registration is open", async () => {
      const handler = buildOAuth();

      await expect(
        handler.findOrCreateUser({ email: body.email }, "google", "org"),
      ).rejects.toThrow(ForbiddenException);
      expect(handler.commandBus.execute).not.toHaveBeenCalled();
    });

    it("never places a new account in a client-chosen organization", async () => {
      process.env.REGISTRATION_MODE = "open";
      const handler = buildOAuth();

      await handler.findOrCreateUser(
        { email: body.email },
        "google",
        "attacker-org",
      );

      expect(
        handler.commandBus.execute.mock.calls[0][0].organizationId,
      ).toBeUndefined();
    });
  });
});
