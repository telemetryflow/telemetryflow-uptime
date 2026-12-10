/**
 * Demo (Tier 5) permissions.
 *
 * Administrator-LEVEL visibility — every :read permission the Administrator
 * role has (full access to view everything) — but strictly READ-ONLY:
 * no create, no update, no delete, no write anywhere.
 */

import { administratorPermissions } from "./administrator";

export const demoPermissions: string[] = Array.from(
  new Set(administratorPermissions.filter((p) => p.endsWith(":read"))),
).sort();
