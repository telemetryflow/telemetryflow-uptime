import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Wave 3 — extends network_discovery_jobs with the auto-discovery orchestration
 * columns. All ADDs are IF NOT EXISTS so this is idempotent even though the
 * Wave 1 create migration already provisioned cidr_range/probe_id/started_at/
 * completed_at — only the genuinely-missing columns (auto_register, candidates,
 * error) are materialised on an already-migrated database.
 */
export class AlterNetworkDiscoveryJobsAddDiscoveryColumns1726000000060
  implements MigrationInterface
{
  name = 'AlterNetworkDiscoveryJobsAddDiscoveryColumns1726000000060';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs ADD COLUMN IF NOT EXISTS cidr_range VARCHAR(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs ADD COLUMN IF NOT EXISTS probe_id UUID`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs ADD COLUMN IF NOT EXISTS auto_register BOOLEAN NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs ADD COLUMN IF NOT EXISTS candidates JSONB NOT NULL DEFAULT '[]'`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs ADD COLUMN IF NOT EXISTS error TEXT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Only drop the columns this migration is responsible for introducing;
    // cidr_range/probe_id/started_at/completed_at are owned by the create migration.
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs DROP COLUMN IF EXISTS error`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs DROP COLUMN IF EXISTS candidates`,
    );
    await queryRunner.query(
      `ALTER TABLE network_discovery_jobs DROP COLUMN IF EXISTS auto_register`,
    );
  }
}
