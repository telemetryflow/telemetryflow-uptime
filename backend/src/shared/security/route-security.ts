/**
 * Zero-trust route metadata.
 *
 * Every route must either declare an authentication guard (a guard class marked
 * with `@AuthenticationGuard()`) or be explicitly marked `@Public(reason)`.
 * Anything else is rejected by DefaultDenyGuard at runtime and by
 * route-security.spec.ts in CI.
 */
import { SetMetadata } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants";

export const PUBLIC_ROUTE_KEY = "tfo:publicRoute";
export const AUTHENTICATION_GUARD_KEY = "tfo:authenticationGuard";
/** Metadata key set by `@SkipJwt()` — turns JwtAuthGuard into a no-op. */
const SKIP_JWT_METADATA = "skipJwt";
const JWT_GUARD_NAME = "JwtAuthGuard";

/**
 * Marks ONE handler as intentionally anonymous. Method-level only, so a new
 * handler added to the same controller is never public by accident.
 */
export const Public = (reason: string): MethodDecorator =>
  SetMetadata(PUBLIC_ROUTE_KEY, reason);

/** Marks a guard class as one that verifies the caller's identity. */
export const AuthenticationGuard = (): ClassDecorator => (target) => {
  Reflect.defineMetadata(AUTHENTICATION_GUARD_KEY, true, target);
};

type Target = object;

export function declaredGuards(handler: Target, controller: Target): unknown[] {
  return [
    ...((Reflect.getMetadata(GUARDS_METADATA, controller) as unknown[]) ?? []),
    ...((Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[]) ?? []),
  ];
}

export function isPublicRoute(handler: Target): boolean {
  return Boolean(Reflect.getMetadata(PUBLIC_ROUTE_KEY, handler));
}

export function hasAuthentication(
  handler: Target,
  controller: Target,
): boolean {
  const skipJwt = Boolean(
    Reflect.getMetadata(SKIP_JWT_METADATA, handler) ??
      Reflect.getMetadata(SKIP_JWT_METADATA, controller),
  );

  return declaredGuards(handler, controller).some((guard) => {
    const type =
      typeof guard === "function"
        ? guard
        : (guard as { constructor: Target }).constructor;
    if (!Reflect.getMetadata(AUTHENTICATION_GUARD_KEY, type)) return false;
    return !(skipJwt && (type as { name: string }).name === JWT_GUARD_NAME);
  });
}
