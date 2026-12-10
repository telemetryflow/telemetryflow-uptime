import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Error Tracking Migration: Create PostgreSQL Issue-state tables
 * Timestamp: 1711900000001 (Monitoring range 1711*, error-tracking sub-range 17119*)
 *
 * Creates the PostgreSQL side of the Error Tracking data model (spec §6.3) —
 * the Issue state that changes through user actions. High-volume append-only
 * events live in ClickHouse (see the clickhouse migrations).
 *
 * Tables:
 * - error_projects          service + environment pair within a workspace/tenant
 * - error_issues            grouped exceptions with state/assignee/first-seen
 * - error_issue_fingerprints fingerprint -> issue mapping (merge/unmerge)
 * - error_issue_activity    state changes, assignments, comments, merges
 * - error_releases          service.version release tracking
 * - error_artifacts         sourcemap / proguard / dsym metadata
 *
 * RLS NOTE (spec §6.3 / §12.1): all error_* tables MUST get tenant_id-based
 * Row-Level Security, like TFO's other configuration tables. The platform does
 * not yet enable Postgres RLS in migrations (tenancy is enforced in the query
 * layer with organization_id/tenant_id filters); when the platform-wide RLS
 * rollout lands, ENABLE ROW LEVEL SECURITY + per-tenant policies must be added
 * here for every table below.
 */
export class CreateErrorTrackingTables1711900000001
  implements MigrationInterface
{
  name = "CreateErrorTrackingTables1711900000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // error_projects — service.name + deployment.environment per tenant/workspace
    await queryRunner.query(`
      CREATE TABLE error_projects (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id         UUID NOT NULL,
        workspace_id      UUID NOT NULL,
        service           TEXT NOT NULL,
        environment       TEXT NOT NULL DEFAULT 'production',
        sentry_public_key TEXT UNIQUE,
        settings          JSONB NOT NULL DEFAULT '{}',
        created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, workspace_id, service, environment)
      )
    `);

    // issue_state enum (spec §6.3)
    await queryRunner.query(`
      CREATE TYPE issue_state AS ENUM (
        'unresolved', 'resolved', 'ignored', 'regressed', 'archived'
      )
    `);

    // error_issues — grouped exceptions with mutable state
    await queryRunner.query(`
      CREATE TABLE error_issues (
        id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id             UUID NOT NULL,
        project_id            UUID NOT NULL REFERENCES error_projects(id),
        short_id              TEXT NOT NULL,
        title                 TEXT NOT NULL,
        culprit               TEXT,
        level                 TEXT NOT NULL,
        state                 issue_state NOT NULL DEFAULT 'unresolved',
        substatus             TEXT,
        assignee_id           UUID,
        assignee_team_id      UUID,
        priority              TEXT DEFAULT 'medium',
        resolved_in_release   TEXT,
        resolved_at           TIMESTAMPTZ,
        ignore_until          TIMESTAMPTZ,
        ignore_until_count    INTEGER,
        first_release         TEXT,
        external_links        JSONB NOT NULL DEFAULT '[]',
        ai_summary            TEXT,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (project_id, short_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX idx_error_issues_tenant_project_state_updated
        ON error_issues (tenant_id, project_id, state, updated_at DESC)
    `);

    // error_issue_fingerprints — fingerprint -> issue mapping (merge/unmerge)
    await queryRunner.query(`
      CREATE TABLE error_issue_fingerprints (
        tenant_id           UUID NOT NULL,
        project_id          UUID NOT NULL,
        fingerprint         CHAR(40) NOT NULL,
        fingerprint_version SMALLINT NOT NULL,
        issue_id            UUID NOT NULL REFERENCES error_issues(id),
        PRIMARY KEY (project_id, fingerprint)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX idx_error_issue_fingerprints_issue
        ON error_issue_fingerprints (issue_id)
    `);

    // error_issue_activity — audit trail for state/assign/comment/merge/link
    await queryRunner.query(`
      CREATE TABLE error_issue_activity (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        issue_id   UUID NOT NULL REFERENCES error_issues(id),
        type       TEXT NOT NULL,
        actor_id   UUID,
        data       JSONB NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX idx_error_issue_activity_issue_created
        ON error_issue_activity (issue_id, created_at DESC)
    `);

    // error_releases — service.version release tracking
    await queryRunner.query(`
      CREATE TABLE error_releases (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id     UUID NOT NULL REFERENCES error_projects(id),
        version        TEXT NOT NULL,
        commit_sha     TEXT,
        deployed_at    TIMESTAMPTZ,
        first_event_at TIMESTAMPTZ,
        UNIQUE (project_id, version)
      )
    `);

    // error_artifacts — sourcemap / proguard / dsym metadata
    await queryRunner.query(`
      CREATE TABLE error_artifacts (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        release_id  UUID NOT NULL REFERENCES error_releases(id),
        kind        TEXT NOT NULL,
        name        TEXT NOT NULL,
        debug_id    UUID,
        storage_key TEXT NOT NULL,
        size_bytes  BIGINT NOT NULL,
        uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (release_id, kind, name)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS error_artifacts`);
    await queryRunner.query(`DROP TABLE IF EXISTS error_releases`);
    await queryRunner.query(`DROP TABLE IF EXISTS error_issue_activity`);
    await queryRunner.query(`DROP TABLE IF EXISTS error_issue_fingerprints`);
    await queryRunner.query(`DROP TABLE IF EXISTS error_issues`);
    await queryRunner.query(`DROP TYPE IF EXISTS issue_state`);
    await queryRunner.query(`DROP TABLE IF EXISTS error_projects`);
  }
}
