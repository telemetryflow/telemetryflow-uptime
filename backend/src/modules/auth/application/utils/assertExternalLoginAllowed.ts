import { UnauthorizedException } from "@nestjs/common";
import { UserEntity } from "../../../iam/infrastructure/persistence/entities/User.entity";

/**
 * OAuth/SSO sign-in has no second-factor step, so it must not become a way
 * around the protections password login enforces. Fails closed for accounts
 * with MFA: they sign in with their password.
 */
export function assertExternalLoginAllowed(user: UserEntity): void {
  if (user.isActive === false || user.deletedAt) {
    throw new UnauthorizedException("Account is deactivated");
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new UnauthorizedException("Account is locked");
  }
  if (user.mfa_enabled) {
    throw new UnauthorizedException(
      "This account uses MFA. Sign in with your password.",
    );
  }
}
