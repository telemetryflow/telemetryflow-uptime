import { RoleHierarchy } from '../../domain/services/RoleHierarchy';

/**
 * Authenticated actor context threaded from the HTTP layer into IAM commands
 * and queries so handlers can enforce multi-tenant scope + anti-escalation
 * rules (the PermissionsGuard only checks permission strings, not scope).
 */
export class ActorContext {
  constructor(
    public readonly userId: string,
    public readonly roles: string[],
    public readonly organizationId: string | null,
    public readonly tenantId: string | null,
    /** Effective permission strings the actor holds (same set the guard checks). */
    public readonly permissions: string[] = [],
  ) {}

  /** Highest RBAC level held by the actor. */
  get maxRoleLevel(): number {
    return RoleHierarchy.maxLevel(this.roles);
  }

  /**
   * True when the actor effectively holds `required`. Mirrors PermissionsGuard
   * matching: exact match, or a held parent ("telemetry:read" covers
   * "telemetry:metrics:read"). Used for anti-escalation — an actor may only
   * grant/revoke a direct permission it could itself satisfy.
   */
  holdsPermission(required: string): boolean {
    return this.permissions.some((held) => {
      if (held === required) return true;
      const heldParts = held.split(':');
      const requiredParts = required.split(':');
      if (heldParts.length < 2 || requiredParts.length < 3) return false;
      const heldResource = heldParts[0];
      const heldAction = heldParts[heldParts.length - 1];
      const requiredResource = requiredParts[0];
      const requiredAction = requiredParts[requiredParts.length - 1];
      return heldResource === requiredResource && heldAction === requiredAction;
    });
  }

  /** True when the actor account is bound to a specific tenant. */
  get isTenantScoped(): boolean {
    return !!this.tenantId;
  }

  /**
   * True only for platform-level actors on NON-tenant-bound accounts — the
   * sole cross-organization operators. A tenant-bound Super Administrator is
   * still confined to their own tenant: tenant binding always wins over
   * role level (per-tenant isolation).
   */
  get isPlatformAdmin(): boolean {
    return !this.tenantId && RoleHierarchy.isPlatformLevel(this.maxRoleLevel);
  }

  /** Build from the Passport-authenticated request user (jwt.strategy). */
  static fromRequest(user: any): ActorContext {
    if (!user) {
      throw new Error('ActorContext.fromRequest requires an authenticated user');
    }
    return new ActorContext(
      user.userId ?? user.sub,
      Array.isArray(user.roles) ? user.roles : [],
      user.organizationId ?? null,
      user.tenantId ?? null,
      Array.isArray(user.permissions) ? user.permissions : [],
    );
  }
}
