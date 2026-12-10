/**
 * A token must name exactly one user.
 *
 * TypeORM drops `{ id: undefined }` from the WHERE clause, so a token without
 * `sub` (or an identity provider reply without an email) used to resolve to the
 * first user row. These tests keep every such lookup fail-closed.
 */
jest.mock("ioredis", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    exists: jest.fn().mockResolvedValue(0),
    setex: jest.fn(),
    quit: jest.fn(),
  })),
}));

import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "../auth.service";
import { TokenService } from "../services/token.service";
import { OAuthCallbackHandler } from "../application/handlers/OAuthCallback.handler";
import { SSOCallbackHandler } from "../application/handlers/SSOCallback.handler";

const firstUserInTable = {
  id: "00000000-0000-0000-0000-00000000aaaa",
  email: "root@example.test",
  isActive: true,
};

const repositoryReturningFirstUser = () => ({
  findOne: jest.fn().mockResolvedValue(firstUserInTable),
  find: jest.fn().mockResolvedValue([]),
  save: jest.fn(),
});

const buildAuthService = (userRepository: unknown): AuthService => {
  const emptyRepository = { find: jest.fn().mockResolvedValue([]) };
  return new AuthService(
    userRepository as any,
    emptyRepository as any,
    emptyRepository as any,
    emptyRepository as any,
    emptyRepository as any,
    {} as any,
    { get: jest.fn() } as unknown as ConfigService,
    {} as any,
    { isSessionValid: jest.fn().mockResolvedValue(true) } as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );
};

describe("Token subject binding", () => {
  it("rejects a token payload without sub and never queries users", async () => {
    const userRepository = repositoryReturningFirstUser();
    const service = buildAuthService(userRepository);

    const result = await service.validateUser({
      userId: "someone-else",
      sessionId: "s1",
    } as any);

    expect(result).toBeNull();
    expect(userRepository.findOne).not.toHaveBeenCalled();
  });

  it("puts the user id in sub on access tokens from the MFA/OAuth/SSO path", () => {
    process.env.JWT_SECRET = "unit-test-access-secret-0000000000000";
    process.env.JWT_REFRESH_SECRET = "unit-test-refresh-secret-000000000000";
    const jwt = new JwtService({ secret: "unit-test-secret" });
    const tokens = new TokenService(jwt, {} as ConfigService);

    const token = tokens.generateAccessToken("user-1", "session-1", "device-1");

    expect(jwt.decode(token)).toMatchObject({
      sub: "user-1",
      sessionId: "session-1",
    });
  });

  it.each([
    ["OAuth", OAuthCallbackHandler, [{ id: "x" }, "google", undefined]],
    ["SSO", SSOCallbackHandler, [{ id: "x" }, false]],
  ])(
    "%s login without an email fails instead of matching the first user",
    async (_name, handlerClass, args) => {
      const userRepository = repositoryReturningFirstUser();
      const handler = Object.create(handlerClass.prototype);
      handler.userRepository = userRepository;

      await expect(
        handler.findOrCreateUser(...(args as unknown[])),
      ).rejects.toThrow(UnauthorizedException);
      expect(userRepository.findOne).not.toHaveBeenCalled();
    },
  );
});
