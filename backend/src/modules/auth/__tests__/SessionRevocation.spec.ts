/**
 * Logout, session revocation and a password change must actually end access:
 * both the access token and the refresh token stop working.
 */
const mockStore = new Map<string, string>();

jest.mock("ioredis", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    setex: jest.fn(async (key: string, _ttl: number, value: string) => {
      mockStore.set(key, value);
    }),
    getdel: jest.fn(async (key: string) => {
      const value = mockStore.get(key) ?? null;
      mockStore.delete(key);
      return value;
    }),
    del: jest.fn(async (key: string) => mockStore.delete(key)),
    quit: jest.fn(),
  })),
}));

import { UnauthorizedException } from "@nestjs/common";
import { AuthService } from "../auth.service";
import { AuthController } from "../auth.controller";
import { SessionService } from "../services/session.service";

const KEY = "session-refresh:token-1";
const nowSeconds = () => Math.floor(Date.now() / 1000);

const build = (
  options: { sessionValid?: boolean; passwordChangedAt?: Date | null } = {},
) => {
  const user = {
    id: "user-1",
    isActive: true,
    passwordChangedAt: options.passwordChangedAt ?? null,
  };
  const empty = { find: jest.fn().mockResolvedValue([]) };
  const jwtService = { sign: jest.fn().mockReturnValue("access") };
  const service = new AuthService(
    { findOne: jest.fn().mockResolvedValue(user) } as any,
    empty as any,
    empty as any,
    empty as any,
    empty as any,
    jwtService as any,
    { get: jest.fn() } as any,
    {} as any,
    {
      isSessionValid: jest
        .fn()
        .mockResolvedValue(options.sessionValid ?? true),
    } as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );
  return { service, jwtService };
};

const payload = (iat = nowSeconds()) =>
  ({ sub: "user-1", sessionId: "session-1", iat }) as any;

describe("Session revocation", () => {
  beforeEach(() => mockStore.clear());

  describe("access token", () => {
    it("stops working once its session is revoked", async () => {
      const { service } = build({ sessionValid: false });

      expect(await service.validateUser(payload())).toBeNull();
    });

    it("stops working once the password changes", async () => {
      const { service } = build({ passwordChangedAt: new Date() });

      expect(
        await service.validateUser(payload(nowSeconds() - 60)),
      ).toBeNull();
    });

    it("keeps working when issued after the last password change", async () => {
      const { service } = build({
        passwordChangedAt: new Date(Date.now() - 60_000),
      });

      expect(await service.validateUser(payload())).toMatchObject({
        userId: "user-1",
      });
    });
  });

  describe("refresh token", () => {
    it.each([
      [
        "its session was revoked",
        `user-1|session-1|${nowSeconds()}`,
        { sessionValid: false },
      ],
      [
        "the password changed after it was issued",
        `user-1|session-1|${nowSeconds() - 60}`,
        { passwordChangedAt: new Date() },
      ],
      [
        "it has no issue time and the password was changed",
        "user-1",
        { passwordChangedAt: new Date(Date.now() - 60_000) },
      ],
    ])("is refused when %s", async (_name, stored, options) => {
      mockStore.set(KEY, stored);
      const { service } = build(options);

      await expect(service.refreshTokens("token-1")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("stays bound to the same session after rotation", async () => {
      mockStore.set(KEY, `user-1|session-1|${nowSeconds()}`);
      const { service, jwtService } = build();

      await service.refreshTokens("token-1");

      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sessionId: "session-1" }),
      );
      expect([...mockStore.values()][0]).toMatch(/^user-1\|session-1\|\d+$/);
    });
  });

  it("logout deletes the stored refresh token", async () => {
    const authService = { logout: jest.fn() };
    const controller = Object.create(AuthController.prototype);
    Object.assign(controller, {
      authService,
      commandBus: { execute: jest.fn() },
      auditService: { logAuth: jest.fn() },
    });

    await controller.logout(
      { refreshToken: "token-1" },
      { user: { userId: "user-1" }, headers: {} },
    );

    expect(authService.logout).toHaveBeenCalledWith("token-1");
  });

  describe("session row per device", () => {
    const sessionsWith = (existing: unknown) => {
      const repository = {
        findOne: jest.fn().mockResolvedValue(existing),
        delete: jest.fn(),
        create: jest.fn((data) => data),
        save: jest.fn(async (entity) => ({ id: "new-id", ...entity })),
      };
      return {
        service: new SessionService(repository as any),
        repository,
      };
    };
    const live = {
      id: "old-id",
      user_id: "user-1",
      terminated_at: null,
      expires_at: new Date(Date.now() + 60_000),
    };

    it("keeps a live session so other tabs stay signed in", async () => {
      const { service, repository } = sessionsWith(live);

      const session = await service.createSession("user-1", "device-1", {});

      expect(session.id).toBe("old-id");
      expect(repository.delete).not.toHaveBeenCalled();
    });

    it("never revives a revoked session", async () => {
      const { service, repository } = sessionsWith({
        ...live,
        terminated_at: new Date(),
      });

      const session = await service.createSession("user-1", "device-1", {});

      expect(session.id).toBe("new-id");
      expect(repository.delete).toHaveBeenCalled();
    });
  });
});
