import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Error Tracking Migration: Sentry integration state (spec §14.2 — Phase 2).
 * Timestamp: 1711900000002 (Monitoring range 1711*, error-tracking sub-range 17119*)
 *
 * One row per tenant/workspace holding the Sentry Integration wiring:
 * - webhook_secret: the shared signing secret, used to recompute the
 *   HMAC-SHA256 over the raw webhook body (sentry-hook-signature). Stored so the
 *   receiver can verify inbound webhooks; it is NEVER returned by the read API
 *   (the GET endpoint returns a `hasSecret` boolean instead).
 * - project_map: maps a Sentry project slug -> an error_projects.id so an
 *   inbound Sentry issue can be attached to the right TFO project.
 *
 * RLS NOTE (spec §12.1): like the other error_* tables, tenant isolation is
 * enforced in the query layer today (tenant_id filters). When the platform-wide
 * Postgres RLS rollout lands, add ENABLE ROW LEVEL SECURITY + a per-tenant
 * policy here too.
 */
export class CreateErrorSentryIntegrations1711900000002
  implements MigrationInterface
{
  name = "CreateErrorSentryIntegrations1711900000002";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE error_sentry_integrations (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id       UUID NOT NULL,
        workspace_id    UUID NOT NULL,
        sentry_org_slug TEXT,
        sentry_base_url TEXT,
        webhook_secret  TEXT NOT NULL,
        project_map     JSONB NOT NULL DEFAULT '{}',
        enabled         BOOLEAN NOT NULL DEFAULT false,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, workspace_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX idx_error_sentry_integrations_enabled
        ON error_sentry_integrations (enabled)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_error_sentry_integrations_enabled`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS error_sentry_integrations`);
  }
}
