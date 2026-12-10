import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { RoleHierarchy } from "@/modules/iam/domain/services/RoleHierarchy";

/**
 * Restricts a route to platform-level operators (Super Administrator / Super
 * Human). Use for anything whose blast radius crosses tenants — shared queues,
 * shared cache — where an organization Administrator must NOT be allowed.
 *
 * Authorization only: always list JwtAuthGuard before it.
 */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest().user;
    if (
      RoleHierarchy.isPlatformLevel(RoleHierarchy.maxLevel(user?.roles ?? []))
    ) {
      return true;
    }
    throw new ForbiddenException("Platform administrator access required");
  }
}
