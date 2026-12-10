/**
 * Auth events carry the user's organization. Without it they are platform-only
 * rows that the organization can no longer see in its own audit trail.
 */
import { AuthController } from "../auth.controller";

const request = {
  user: { userId: "me", email: "me@example.test", organizationId: "org-1" },
  ip: "127.0.0.1",
  headers: {},
  socket: {},
};

const build = (loginResult: unknown) => {
  const auditService = { logAuth: jest.fn() };
  const controller = Object.create(AuthController.prototype);
  Object.assign(controller, {
    auditService,
    authService: {
      login:
        loginResult instanceof Error
          ? jest.fn().mockRejectedValue(loginResult)
          : jest.fn().mockResolvedValue(loginResult),
      logout: jest.fn(),
    },
    userRepository: {
      findOne: jest.fn().mockResolvedValue({ organization_id: "org-1" }),
    },
    commandBus: { execute: jest.fn().mockResolvedValue({}) },
    deviceService: {
      getUserDevices: jest.fn().mockResolvedValue([{ id: "d" }]),
      revokeDevice: jest.fn(),
    },
    sessionService: {
      getUserSessions: jest.fn().mockResolvedValue([{ id: "s" }]),
      revokeSession: jest.fn(),
      revokeDeviceSessions: jest.fn(),
    },
    redeemInvite: jest
      .fn()
      .mockResolvedValue({ id: "i", organization_id: "org-1" }),
  });
  return { controller: controller as any, auditService };
};

const credentials = { email: "me@example.test", password: "x" };

describe("Auth audit events are attributed to an organization", () => {
  it.each([
    ["successful login", { user: { id: "me", organizationId: "org-1" } }],
    ["login awaiting MFA", { mfaRequired: true }],
    ["failed login", new Error("Invalid email or password")],
  ])("%s", async (_name, outcome) => {
    const { controller, auditService } = build(outcome);

    await controller.login(credentials, request).catch(() => undefined);

    expect(auditService.logAuth.mock.calls[0][2]).toMatchObject({
      organizationId: "org-1",
    });
  });

  it.each([
    ["register", (c: any) => c.register({ email: "n@example.test" }, request)],
    ["logout", (c: any) => c.logout({ refreshToken: "t" }, request)],
    ["device revocation", (c: any) => c.revokeDevice("d", request)],
    ["session revocation", (c: any) => c.revokeSession("s", request)],
  ])("%s", async (_name, call) => {
    const { controller, auditService } = build({});

    await call(controller);

    expect(auditService.logAuth.mock.calls[0][2]).toMatchObject({
      organizationId: "org-1",
    });
  });
});
