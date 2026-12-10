import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cardinality Migration (PostgreSQL): obs_catalog_columns
 * Timestamp: 1727000000002 (Cardinality module range 1727*)
 *
 * Per-column tier state (T1–T5), status (candidate/stable/moving), and the
 * derived-from mapping for T3 derived columns. FK to obs_catalog_tables.
 */
export class CreateObsCatalogColumnsTable1727000000002 implements MigrationInterface {
  name = 'CreateObsCatalogColumnsTable1727000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS obs_catalog_columns (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id   UUID,
        catalog_table_id  UUID NOT NULL,
        table_name        VARCHAR(255) NOT NULL,
        column_name       VARCHAR(255) NOT NULL,
        data_type         VARCHAR(100),
        tier              VARCHAR(10) NOT NULL DEFAULT 'T4',
        status            VARCHAR(20) NOT NULL DEFAULT 'candidate',
        derived_from      VARCHAR(255),
        last_tier_change  TIMESTAMPTZ,
        last_ddl_at       TIMESTAMPTZ,
        metadata          JSONB,
        is_active         BOOLEAN NOT NULL DEFAULT true,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at        TIMESTAMPTZ,
        CONSTRAINT FK_obs_catalog_columns_table
          FOREIGN KEY (catalog_table_id) REFERENCES obs_catalog_tables (id) ON DELETE CASCADE
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_columns_organization_id ON obs_catalog_columns (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_columns_catalog_table_id ON obs_catalog_columns (catalog_table_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_columns_table_column ON obs_catalog_columns (table_name, column_name)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_columns_tier ON obs_catalog_columns (tier)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_columns_status ON obs_catalog_columns (status)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS UQ_obs_catalog_columns_org_table_column ON obs_catalog_columns (organization_id, table_name, column_name) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS UQ_obs_catalog_columns_org_table_column`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_columns_status`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_columns_tier`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_columns_table_column`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_columns_catalog_table_id`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_columns_organization_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS obs_catalog_columns`);
  }
}
