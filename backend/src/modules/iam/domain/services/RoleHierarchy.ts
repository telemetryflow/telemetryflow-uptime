/**
 * Role Hierarchy (RBAC tier ordering).
 *
 * Maps the seeded system role names to a comparable level so the application
 * layer can enforce two multi-tenant invariants:
 *   1. Anti-escalation — an actor may only assign roles at or below their own
 *      highest level (an Administrator can never mint a Super Administrator).
 *   2. Platform bypass — only Super Administrator (and the internal Super
 *      Human) may operate across organization boundaries.
 *
 * Custom (non-system) roles default to level 0: assignable by any actor with
 * `roles:write`, never a privilege-escalation vector on its own.
 */
export const ROLE_LEVELS: Record<string, number> = {
  'Super Human': 100,
  'Super Administrator': 90,
  Administrator: 80,
  Developer: 60,
  Viewer: 40,
  Demo: 30,
};

/** Minimum level that bypasses organization/tenant scoping. */
export const PLATFORM_LEVEL = 90;

export class RoleHierarchy {
  static levelOf(roleName: string): number {
    return ROLE_LEVELS[roleName] ?? 0;
  }

  /** Highest level among the actor's role names (0 when none are known). */
  static maxLevel(roleNames: string[]): number {
    return roleNames.reduce((max, name) => Math.max(max, RoleHierarchy.levelOf(name)), 0);
  }

  /** True for Super Administrator / Super Human — cross-org operators. */
  static isPlatformLevel(level: number): boolean {
    return level >= PLATFORM_LEVEL;
  }

  /** Anti-escalation: target role must not exceed the actor's own level. */
  static canAssignRole(actorLevel: number, targetRoleName: string): boolean {
    return RoleHierarchy.levelOf(targetRoleName) <= actorLevel;
  }
}
