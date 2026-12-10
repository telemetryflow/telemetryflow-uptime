import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Deployment Tracking Migration: PostgreSQL deployment STATE
 * Timestamp: 1731000000001 (Deployment Tracking range 1731*)
 *
 * PostgreSQL holds the current, mutable state of each deployment — one row per
 * `(tenant_id, provider, external_id)`. The append-only status-transition
 * timeline (markers + DORA) lives in ClickHouse `deployment_events`. See
 * docs/architecture/deployment-tracking-guidelines.md §2.
 *
 * Canonical fields mirror the `DeploymentEvent` contract: provider/external_id
 * is the idempotency key, `service`+`version` is the correlation join to
 * telemetry + Error Tracking releases, `actor_hash` is a hashed actor id (PII
 * minimized like Error-Tracking user ids), and `url` is display-only (never
 * fetched server-side — SSRF guard, guidelines §8).
 *
 * RLS NOTE: tenancy is enforced in the query layer (tenant_id/project_id
 * filters) until the platform-wide Postgres RLS rollout lands, consistent with
 * the error_* tables.
 */
export class CreateDeploymentTrackingTables1731000000001
  implements MigrationInterface
{
  name = "CreateDeploymentTrackingTables1731000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // deployment_provider — the source pipeline/system (guidelines §2).
    await queryRunner.query(`
      CREATE TYPE deployment_provider AS ENUM (
        'github', 'gitlab', 'bitbucket', 'jenkins', 'aws', 'azure', 'argocd', 'cli'
      )
    `);

    // deployment_status — lifecycle (guidelines §2).
    await queryRunner.query(`
      CREATE TYPE deployment_status AS ENUM (
        'queued', 'running', 'success', 'failed', 'rolled_back'
      )
    `);

    // deployments — current state per (tenant, provider, external_id).
    await queryRunner.query(`
      CREATE TABLE deployments (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id     UUID NOT NULL,
        workspace_id  UUID NOT NULL,
        project_id    UUID NOT NULL,
        provider      deployment_provider NOT NULL,
        external_id   TEXT NOT NULL,
        service       TEXT NOT NULL,
        version       TEXT NOT NULL,
        environment   TEXT NOT NULL DEFAULT 'production',
        status        deployment_status NOT NULL DEFAULT 'queued',
        commit_sha    TEXT,
        commit_ref    TEXT,
        actor_hash    TEXT,
        url           TEXT,
        started_at    TIMESTAMPTZ,
        finished_at   TIMESTAMPTZ,
        metadata      JSONB NOT NULL DEFAULT '{}',
        created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, provider, external_id)
      )
    `);

    // Primary list/query access path: a tenant's recent deploys for a service.
    await queryRunner.query(`
      CREATE INDEX idx_deployments_tenant_project_started
        ON deployments (tenant_id, project_id, service, started_at DESC)
    `);

    // Correlation lookups by service + version (release join, guidelines §6).
    await queryRunner.query(`
      CREATE INDEX idx_deployments_tenant_service_version
        ON deployments (tenant_id, service, version)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS deployments`);
    await queryRunner.query(`DROP TYPE IF EXISTS deployment_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS deployment_provider`);
  }
}
