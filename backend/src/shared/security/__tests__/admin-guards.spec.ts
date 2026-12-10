import { ExecutionContext, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { UseGuards } from "@nestjs/common";

import { JwtAuthGuard } from "../../../modules/auth/guards/jwt-auth.guard";
import { PlatformAdminGuard } from "../../../modules/auth/guards/platform-admin.guard";
import { SkipJwt } from "../../../modules/auth/decorators/skip-jwt.decorator";
import { DefaultDenyGuard } from "../default-deny.guard";
import { Public } from "../route-security";

class Sample {
  unguarded() {}

  @Public("test")
  open() {}

  @UseGuards(JwtAuthGuard)
  secured() {}

  @UseGuards(JwtAuthGuard)
  @SkipJwt()
  skipped() {}
}

const contextFor = (
  handler: keyof Sample,
  user?: unknown,
): ExecutionContext =>
  ({
    getHandler: () => Sample.prototype[handler],
    getClass: () => Sample,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe("DefaultDenyGuard", () => {
  const guard = new DefaultDenyGuard();

  it("denies a route with no guard and no @Public", () => {
    expect(() => guard.canActivate(contextFor("unguarded"))).toThrow(
      UnauthorizedException,
    );
  });

  it("allows an explicitly public route", () => {
    expect(guard.canActivate(contextFor("open"))).toBe(true);
  });

  it("defers to a declared authentication guard", () => {
    expect(guard.canActivate(contextFor("secured"))).toBe(true);
  });

  it("denies when @SkipJwt leaves no authenticator", () => {
    expect(() => guard.canActivate(contextFor("skipped"))).toThrow(
      UnauthorizedException,
    );
  });
});

describe("PlatformAdminGuard", () => {
  const guard = new PlatformAdminGuard();

  it.each(["Super Administrator", "Super Human"])("allows %s", (role) => {
    expect(guard.canActivate(contextFor("open", { roles: [role] }))).toBe(true);
  });

  it.each(["Administrator", "Developer", "Viewer", "Demo", "custom"])(
    "rejects %s",
    (role) => {
      expect(() =>
        guard.canActivate(contextFor("open", { roles: [role] })),
      ).toThrow(ForbiddenException);
    },
  );

  it("rejects an anonymous request", () => {
    expect(() => guard.canActivate(contextFor("open"))).toThrow(
      ForbiddenException,
    );
  });
});
