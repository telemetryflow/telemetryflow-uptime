/**
 * Shared tenancy helpers for all monitoring seed files.
 *
 * Usage in seeds:
 *   import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";
 *
 *   async run(dataSource: DataSource): Promise<void> {
 *     const orgId = await resolveSeedOrgId(dataSource);
 *     ...
 *   }
 *
 * This resolves the org UUID DIRECTLY from the database at seed execution time.
 * No dependency on env vars or module load order.
 */

import { DataSource } from "typeorm";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolve the default organization UUID from the database.
 * Call this inside seed.run(dataSource) — NOT at module top-level.
 *
 * Priority:
 *   1. process.env.DEFAULT_ORGANIZATION_ID (if valid UUID)
 *   2. organizations table WHERE code = 'TELEMETRIDATA'
 *   3. First organization in the table (absolute fallback)
 */
export async function resolveSeedOrgId(
  dataSource: DataSource,
): Promise<string> {
  const envOrgId = process.env.DEFAULT_ORGANIZATION_ID || "";
  if (UUID_RE.test(envOrgId)) return envOrgId;

  try {
    let rows = await dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' LIMIT 1`,
    );
    if (!rows?.length) {
      rows = await dataSource.query(
        `SELECT organization_id FROM organizations ORDER BY created_at ASC LIMIT 1`,
      );
    }
    if (rows?.length && rows[0].organization_id) {
      return rows[0].organization_id;
    }
  } catch {
    // Table might not exist yet — fall through to hardcoded default
  }

  return "a0000000-0000-0000-0000-000000000001";
}

/**
 * Resolve the superadmin user UUID from the database.
 * Call this inside seed.run(dataSource) — NOT at module top-level.
 *
 * The IAM seed (08-DefaultUsersSeed) generates random UUIDs for users, so a
 * hardcoded created_by value will ALWAYS violate the alert_rules FK constraint.
 * This resolver picks the real user ID at seed execution time.
 *
 * Priority:
 *   1. users table WHERE email = 'superadmin.telemetryflow@telemetryflow.id'
 *   2. user_roles JOIN roles WHERE roles.name = 'Super Administrator'
 *   3. First active user in the default organization
 *
 * Throws if no user can be resolved — inserting an alert rule with a
 * non-existent created_by is always a hard error.
 */
export async function resolveSeedUserId(
  dataSource: DataSource,
): Promise<string> {
  try {
    // 1. Direct email lookup (fixed in IAM seed)
    let rows = await dataSource.query(
      `SELECT id FROM users WHERE email = 'superadmin.telemetryflow@telemetryflow.id' LIMIT 1`,
    );
    if (rows?.length && rows[0].id) return rows[0].id;

    // 2. Resolve via Super Administrator role membership
    rows = await dataSource.query(
      `SELECT u.id
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       WHERE r.name = 'Super Administrator'
       LIMIT 1`,
    );
    if (rows?.length && rows[0].id) return rows[0].id;

    // 3. First active user in the default org
    const orgId = await resolveSeedOrgId(dataSource);
    rows = await dataSource.query(
      `SELECT id FROM users WHERE organization_id = $1 AND "isActive" = true ORDER BY created_at ASC LIMIT 1`,
      [orgId],
    );
    if (rows?.length && rows[0].id) return rows[0].id;
  } catch {
    // Tables might not exist yet — fall through to error below
  }

  throw new Error(
    "resolveSeedUserId: no user found. Ensure the IAM default users seed (08-DefaultUsersSeed) has run before seeding alert rules.",
  );
}
