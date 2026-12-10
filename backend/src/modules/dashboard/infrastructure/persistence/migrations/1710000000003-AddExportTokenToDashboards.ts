import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExportTokenToDashboards1710000000003 implements MigrationInterface {
  name = 'AddExportTokenToDashboards1710000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add export_token column
    await queryRunner.query(`
      ALTER TABLE "dashboards"
      ADD COLUMN "export_token" VARCHAR(64) NULL
    `);

    // Create unique index on export_token (only for non-null values)
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_dashboards_export_token"
      ON "dashboards" ("export_token")
      WHERE "export_token" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop index
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_dashboards_export_token"
    `);

    // Drop column
    await queryRunner.query(`
      ALTER TABLE "dashboards"
      DROP COLUMN IF EXISTS "export_token"
    `);
  }
}
