import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * RUM Migration (PostgreSQL): Create rum_apps indices
 * Timestamp: 1726000000002 (RUM module range 1726*)
 *
 * - Unique index on public_key: the public key is the ingestion credential resolved
 *   per-request; it must map to exactly one app.
 * - Index on organization_id: all read/query paths are org-scoped.
 */
export class CreateRumAppIndices1726000000002 implements MigrationInterface {
  name = 'CreateRumAppIndices1726000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_rum_apps_public_key ON rum_apps(public_key)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_rum_apps_organization_id ON rum_apps(organization_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_rum_apps_organization_id`);
    await queryRunner.query(`DROP INDEX IF EXISTS uq_rum_apps_public_key`);
  }
}
