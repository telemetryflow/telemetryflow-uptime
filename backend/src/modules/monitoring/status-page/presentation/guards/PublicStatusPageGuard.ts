import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from "@nestjs/common";

/**
 * Explicit, auditable secure-bypass guard for the PUBLIC status-page surface
 * (`/public/status/*`).
 *
 * These routes are intentionally unauthenticated — a public status page is
 * meant to be read without a JWT. The danger is NOT that they are public, but
 * that they were public *by the ABSENCE of a guard* ("no @UseGuards"), which is
 * indistinguishable from an endpoint someone simply forgot to protect. This
 * guard turns that implicit, invisible bypass into an EXPLICIT, greppable,
 * auditable decision:
 *
 *   @UseGuards(ThrottlerGuard, PublicStatusPageGuard)   // ← public ON PURPOSE
 *
 * It does NOT authenticate and does NOT widen access: it always admits the
 * request, and the handler is still responsible for the real authorization
 * invariant — every public route MUST filter `is_public = true` (and
 * `deleted_at IS NULL`) so private pages are never exposed by slug or token.
 * The guard records the bypass (debug log + `req.publicStatusBypass = true`)
 * so security review and request tracing can see that the anonymity here is
 * deliberate. Pair it with `ThrottlerGuard` + `@Throttle` (see
 * PublicDashboardController) to blunt slug/token enumeration and DDoS.
 */
@Injectable()
export class PublicStatusPageGuard implements CanActivate {
  private readonly logger = new Logger(PublicStatusPageGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();

    // Mark the request so downstream (interceptors, audit, tracing) can see the
    // public bypass was taken on purpose rather than by a missing guard.
    req.publicStatusBypass = true;

    this.logger.debug(
      `Public status-page bypass: ${req.method} ${req.originalUrl ?? req.url} ` +
        `(handler enforces is_public=true)`,
    );

    // Always admit — authorization lives in the handler's is_public filter.
    return true;
  }
}
