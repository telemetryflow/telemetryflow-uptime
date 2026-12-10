/**
 * Device and session ids are only usable by their owner, the 6-digit email
 * code cannot be guessed indefinitely, and SuperAdminGuard reads the
 * authenticated principal correctly.
 */
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { AuthController } from "../auth.controller";
import { SuperAdminGuard } from "../guards/super-admin.guard";
import { EmailVerificationService } from "../services/email-verification.service";

const request = {
  user: { userId: "me", email: "me@example.test" },
  headers: {},
  socket: {},
};

const build = () => {
  const deviceService = {
    getUserDevices: jest.fn().mockResolvedValue([{ id: "my-device" }]),
    updateDeviceName: jest.fn(),
    trustDevice: jest.fn(),
    revokeDevice: jest.fn(),
  };
  const sessionService = {
    getUserSessions: jest.fn().mockResolvedValue([{ id: "my-session" }]),
    revokeSession: jest.fn(),
    revokeDeviceSessions: jest.fn(),
  };
  const controller = Object.create(AuthController.prototype);
  Object.assign(controller, {
    deviceService,
    sessionService,
    auditService: { logAuth: jest.fn() },
  });
  return {
    controller: controller as AuthController,
    deviceService,
    sessionService,
  };
};

describe("Device and session ownership", () => {
  it("cannot rename or trust someone else's device", async () => {
    const { controller, deviceService } = build();

    await expect(
      controller.updateDevice(
        "their-device",
        { name: "x", isTrusted: true } as any,
        request as any,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(deviceService.updateDeviceName).not.toHaveBeenCalled();
    expect(deviceService.trustDevice).not.toHaveBeenCalled();
  });

  it("cannot revoke someone else's device", async () => {
    const { controller, deviceService, sessionService } = build();

    await expect(
      controller.revokeDevice("their-device", request),
    ).rejects.toThrow(NotFoundException);
    expect(deviceService.revokeDevice).not.toHaveBeenCalled();
    expect(sessionService.revokeDeviceSessions).not.toHaveBeenCalled();
  });

  it("cannot revoke someone else's session", async () => {
    const { controller, sessionService } = build();

    await expect(
      controller.revokeSession("their-session", request),
    ).rejects.toThrow(NotFoundException);
    expect(sessionService.revokeSession).not.toHaveBeenCalled();
  });

  it("can revoke one's own session", async () => {
    const { controller, sessionService } = build();

    await controller.revokeSession("my-session", request);

    expect(sessionService.revokeSession).toHaveBeenCalledWith(
      "my-session",
      "Revoked by user",
    );
  });
});

describe("Email verification code", () => {
  it("stops accepting the code after five wrong guesses", async () => {
    const userRepository = { update: jest.fn() };
    const service = new (EmailVerificationService as any)(userRepository);
    service.verificationTokens.set("code:a@example.test", {
      userId: "u",
      email: "a@example.test",
      token: "link-token",
      code: "123456",
      expiresAt: new Date(Date.now() + 60_000),
    });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(
        service.verifyByCode("a@example.test", "000000"),
      ).rejects.toThrow(BadRequestException);
    }

    await expect(
      service.verifyByCode("a@example.test", "123456"),
    ).rejects.toThrow(BadRequestException);
    expect(userRepository.update).not.toHaveBeenCalled();
  });
});

describe("SuperAdminGuard", () => {
  it("checks the userId carried by the authenticated principal", async () => {
    const adminManagementService = {
      isSuperAdmin: jest.fn().mockResolvedValue(true),
    };
    const guard = new SuperAdminGuard(adminManagementService as any);
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { userId: "me" } }),
      }),
    };

    await expect(guard.canActivate(context as any)).resolves.toBe(true);
    expect(adminManagementService.isSuperAdmin).toHaveBeenCalledWith("me");
  });
});
