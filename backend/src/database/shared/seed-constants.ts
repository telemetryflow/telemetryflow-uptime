/**
 * Shared static tenancy constants for monitoring seed files.
 *
 * These are the canonical seed-time identifiers reused across cache/queue and
 * other monitoring ClickHouse seeds. Import these instead of redeclaring the
 * same literals in every seed file.
 *
 * Usage:
 *   import {
 *     resolveSeedOrgIdSync,
 *     SEED_WORKSPACE_ID,
 *     SEED_TENANT_ID,
 *   } from "@/database/shared/seed-constants";
 *
 * For the org ID, prefer `resolveSeedOrgIdSync()` (reads env dynamically at
 * call time) over the deprecated `SEED_ORG_ID` const (reads env once at module
 * import time). For PostgreSQL seeds that need the org ID resolved from the
 * database at execution time, prefer `resolveSeedOrgId(dataSource)` from
 * `./seed-tenancy` instead.
 */

/** Hardcoded fallback UUID — only used when neither env nor DB is available. */
export const FALLBACK_SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

/**
 * Resolve the seed org ID from process.env.DEFAULT_ORGANIZATION_ID.
 *
 * Reads the env var dynamically at CALL TIME (not module import time), so it
 * picks up values set by dotenv or by the seed runner's DB resolution step.
 *
 * Priority:
 *   1. process.env.DEFAULT_ORGANIZATION_ID (if non-empty)
 *   2. FALLBACK_SEED_ORG_ID (hardcoded — absolute last resort)
 *
 * NOTE: This does NOT query the database. For DB-resolved org IDs in PG seeds,
 * use `resolveSeedOrgId(dataSource)` from `./seed-tenancy`. For ClickHouse
 * seeds, the seed runner resolves the org ID from PG and writes it to
 * process.env.DEFAULT_ORGANIZATION_ID before seeds run.
 */
export function resolveSeedOrgIdSync(): string {
  const envVal = process.env.DEFAULT_ORGANIZATION_ID;
  if (envVal && envVal.trim()) {
    return envVal.trim();
  }
  // Absolute last resort — the org likely doesn't exist in the DB.
  return FALLBACK_SEED_ORG_ID;
}

/**
 * @deprecated Use `resolveSeedOrgIdSync()` instead.
 *
 * This const evaluates ONCE at module import time. If dotenv loads .env after
 * this module is imported (or if DEFAULT_ORGANIZATION_ID is empty and the seed
 * runner hasn't yet resolved it from the DB), the value will be the hardcoded
 * fallback UUID.
 */
export const SEED_ORG_ID = resolveSeedOrgIdSync();

export const SEED_WORKSPACE_ID = 'a0000000-0000-0000-0000-000000000002';

export const SEED_TENANT_ID = 'a0000000-0000-0000-0000-000000000003';
