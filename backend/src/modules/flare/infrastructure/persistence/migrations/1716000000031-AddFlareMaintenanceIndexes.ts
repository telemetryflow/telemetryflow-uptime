import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Supporting indexes for flare maintenance:
 *  - `IDX_irm_flares_created_at` — the global retention sweep filters on
 *    `created_at < cutoff` across all orgs.
 *  - `IDX_irm_flares_status_pending` — the async scan worker lists live flares
 *    still in `status = 'received'` (partial, soft-delete-aware).
 *
 * Index-only; `down()` drops the indexes (no data loss).
 */
export class AddFlareMaintenanceIndexes1716000000031
  implements MigrationInterface
{
  name = "AddFlareMaintenanceIndexes1716000000031";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_flares_created_at" ON irm_flares (created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_flares_status_pending"
       ON irm_flares (status)
       WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Index-only rollback — no flare rows are affected.
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_irm_flares_status_pending"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_irm_flares_created_at"`);
  }
}
