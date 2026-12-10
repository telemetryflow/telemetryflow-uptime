/**
 * Error Tracking — Default Project Seed (PostgreSQL, CORE/production).
 *
 * Creates ONE default `error_projects` row for TelemetryFlow (Telemetri Data
 * Indonesia / TDID — single org), so the native OTLP ingest path and the
 * Sentry-compatible DSN gateway always have a project to resolve against on a
 * fresh install. This is REAL platform config, not demo data: it runs even when
 * TELEMETRYFLOW_USE_MOCK=false. Demo/sample issues + events are served via the
 * frontend mock layer (config.useMock=true), never seeded into production.
 *
 * Grounding:
 * - tenant_id = the default organization id (error-tracking resolves tenant from
 *   TenantContext.organizationId — see ErrorTracking.controller.ts).
 * - workspace_id = the same org id: the runtime uses `workspaceId ?? organizationId`
 *   for single-org TDID (ErrorTracking.controller.ts workspaceId()), so the seed
 *   MUST match that so the running app's lookups hit this row.
 * - org id resolved from the DB (code='TELEMETRIDATA') via resolveSeedOrgId.
 *
 * RUNTIME-VERIFY (no cluster this session): not yet run against a live PostgreSQL.
 * Confirm the row inserts once and is idempotent on re-seed before production.
 */

import { randomBytes } from "crypto";
import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../../database/shared/BaseSeed";
import { resolveSeedOrgId } from "../../../../../../database/shared/seed-tenancy";

const DEFAULT_SERVICE = "telemetryflow-platform";
const DEFAULT_ENVIRONMENT = "production";

export class SeedErrorTrackingDefaultProject1711900000010 extends BaseSeed {
  name = "SeedErrorTrackingDefaultProject1711900000010";
  moduleName = "monitoring-error-tracking";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding default error-tracking project (TDID)...");

    const tenantId = await resolveSeedOrgId(dataSource);
    if (!tenantId) {
      this.logError("Cannot seed — default organization not resolved; skipping");
      return;
    }
    // Single-org TDID: workspace falls back to the org id (matches the runtime).
    const workspaceId = tenantId;

    const inserted = await this.insertIfNotExists(
      dataSource,
      "error_projects",
      {
        tenant_id: tenantId,
        workspace_id: workspaceId,
        service: DEFAULT_SERVICE,
        environment: DEFAULT_ENVIRONMENT,
        // Sentry-style public key (32 hex) — the DSN gateway resolves against this.
        sentry_public_key: randomBytes(16).toString("hex"),
        settings: JSON.stringify({ sampleRate: 1 }),
      },
      ["tenant_id", "workspace_id", "service", "environment"],
    );

    if (inserted) {
      this.logSuccess(
        `Default project created: ${DEFAULT_SERVICE}/${DEFAULT_ENVIRONMENT}`,
      );
    } else {
      this.logSkip("Default project already exists, skipping");
    }
  }
}
