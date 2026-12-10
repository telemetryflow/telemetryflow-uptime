/**
 * Super Human (internal Tier 0) permissions.
 *
 * Unrestricted: multi-region, no filters, 100% of permissions.
 * Hidden account — never shown in user data rows.
 */

import { superAdminPermissions } from "./super-admin";

export const superHumanPermissions: string[] = [...superAdminPermissions];
