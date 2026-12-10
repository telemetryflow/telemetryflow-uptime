/**
 * Role-permission mapping barrel.
 *
 * Aggregates per-role permission name arrays and exports a combined
 * `allRolePermissions` map keyed by role name (as stored in the `roles`
 * table). Used by `07-RolePermissionsSeed`.
 */

export { superAdminPermissions } from "./super-admin";
export { superHumanPermissions } from "./super-human";
export { administratorPermissions } from "./administrator";
export { developerPermissions } from "./developer";
export { viewerPermissions } from "./viewer";
export { demoPermissions } from "./demo";

import { superAdminPermissions } from "./super-admin";
import { superHumanPermissions } from "./super-human";
import { administratorPermissions } from "./administrator";
import { developerPermissions } from "./developer";
import { viewerPermissions } from "./viewer";
import { demoPermissions } from "./demo";

/**
 * Role name → permission names. Keys match the `roles.name` values.
 */
export const allRolePermissions: Record<string, string[]> = {
  "Super Human": superHumanPermissions,
  "Super Administrator": superAdminPermissions,
  Administrator: administratorPermissions,
  Developer: developerPermissions,
  Viewer: viewerPermissions,
  Demo: demoPermissions,
};
