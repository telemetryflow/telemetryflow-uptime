import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { RoleHierarchy } from "@/modules/iam/domain/services/RoleHierarchy";

/**
 * Tenant-isolation guard for routes carrying an `:organizationId` path param.
 *
 * A non-platform caller may only act on their OWN organization; a request whose
 * `:organizationId` points at another org is rejected with NotFoundException so
 * cross-org probes cannot distinguish "exists in another org" from "does not
 * exist". Platform-level roles (Super Administrator / Super Human) bypass the
 * check and may act on any organization by design.
 *
 * Routes without an `:organizationId` param (e.g. `GET /organizations/me`,
 * `POST /organizations`) are not scoped here and pass through untouched.
 *
 * Must run AFTER JwtAuthGuard (which populates `req.user`). Apply at controller
 * level alongside JwtAuthGuard + PermissionsGuard.
 */
@Injectable()
export class OrgScopeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const paramOrg: string | undefined = req.params?.organizationId;

    // No org in the path → nothing for this guard to scope.
    if (!paramOrg) {
      return true;
    }

    const isPlatform = RoleHierarchy.isPlatformLevel(
      RoleHierarchy.maxLevel(req.user?.roles ?? []),
    );
    if (isPlatform) {
      return true;
    }

    if (req.user?.organizationId && req.user.organizationId === paramOrg) {
      return true;
    }

    throw new NotFoundException("Organization not found");
  }
}
