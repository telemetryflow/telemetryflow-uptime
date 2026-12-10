const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

import { ForbiddenException } from "@nestjs/common";

let _cachedOrgId: string | null = null;

/**
 * Resolve the default organization ID.
 *
 * Priority:
 *   1. Cached value set by AppModule.onApplicationBootstrap() (DB-resolved UUID)
 *   2. DEFAULT_ORGANIZATION_ID env var (only if it's a valid UUID)
 *   3. Empty string (caller must handle gracefully)
 *
 * NEVER returns a non-UUID value (e.g. org code "TELEMETRIDATA") — that would
 * cause ClickHouse queries with organization_id = "TELEMETRIDATA" to return 0 rows.
 */
export function getDefaultOrgId(): string {
  if (_cachedOrgId) return _cachedOrgId;

  const envVal = process.env.DEFAULT_ORGANIZATION_ID || "";
  if (UUID_RE.test(envVal)) {
    _cachedOrgId = envVal;
    return envVal;
  }

  // Do NOT fall back to CLICKHOUSE_LOGS_DEFAULT_ORG_ID — it's an org CODE
  // (e.g. "TELEMETRIDATA"), not a UUID.  Returning it here would poison every
  // ClickHouse query that uses this as organization_id.
  return "";
}

export function setDefaultOrgId(orgId: string): void {
  if (orgId && UUID_RE.test(orgId)) {
    _cachedOrgId = orgId;
  }
}

export function resolveOrganizationId(req: any): string {
  return (
    req?.user?.organizationId ||
    req?.apiKey?.organizationId ||
    getDefaultOrgId() ||
    ""
  );
}

/**
 * Resolve the organization scope for a USER-FACING API from the authenticated
 * user (JWT context). An authenticated token that carries NO organizationId
 * must be REJECTED — never silently fall back to the default org: the fallback
 * would read/write another tenant's data on multi-tenant deployments
 * (AUDIT 2026-09-27 MEDIUM, 2026-09-28 systemic LOW).
 *
 * Use this in controllers for user-facing endpoints; getDefaultOrgId() /
 * resolveOrganizationId() remain reserved for machine/ingestion paths.
 */
export function requireOrgId(
  user: { organizationId?: string | null } | null | undefined,
): string {
  const orgId = user?.organizationId;
  if (!orgId) {
    throw new ForbiddenException(
      "Authenticated user has no organization scope",
    );
  }
  return orgId;
}
