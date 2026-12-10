import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Add alert_instances.value_history (jsonb).
 *
 * Retains a rolling per-evaluation value history on each alert instance so the
 * snapshot trend chart can render REAL evaluated values instead of a synthetic
 * ramp. Capped to the most recent samples by the domain aggregate.
 */
export class AddAlertInstanceValueHistory1710000000015
  implements MigrationInterface
{
  name = "AddAlertInstanceValueHistory1710000000015";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "value_history" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "value_history"
    `);
  }
}
