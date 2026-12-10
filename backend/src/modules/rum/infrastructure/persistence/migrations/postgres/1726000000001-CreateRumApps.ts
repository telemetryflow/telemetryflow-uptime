import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * RUM Migration (PostgreSQL): Create rum_apps
 * Timestamp: 1726000000001 (RUM module range 1726*)
 *
 * Per-application ingestion registration for Real User Monitoring. The browser is
 * untrusted, so authentication is by a PUBLIC key (`tfo_rum_pk_…`) plus a server-side
 * enforced origin allowlist — never a secret API key. One row per instrumented app,
 * org-scoped, soft-deletable.
 */
export class CreateRumApps1726000000001 implements MigrationInterface {
  name = 'CreateRumApps1726000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS rum_apps (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL,
        name VARCHAR(255) NOT NULL,
        public_key VARCHAR(128) NOT NULL,
        origin_allowlist JSONB NOT NULL DEFAULT '[]',
        sampling_head_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS rum_apps`);
  }
}
