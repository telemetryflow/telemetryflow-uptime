import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Add alert_instances.snapshot_metadata (jsonb).
 *
 * Stores the raw renderer input captured at snapshot-generation time so the
 * snapshot image can be reproduced identically after the SVG file is cleaned up
 * by the retention sweeper (AlertSnapshotCleanupScheduler deletes only the file,
 * never this metadata). Enables GET /alert-instances/:id/snapshot (and the
 * regenerate endpoint) to faithfully recreate the original chart.
 */
export class AddAlertSnapshotMetadata1710000000014
  implements MigrationInterface
{
  name = "AddAlertSnapshotMetadata1710000000014";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "snapshot_metadata" jsonb
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "snapshot_metadata"
    `);
  }
}
