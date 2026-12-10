import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cardinality Migration (PostgreSQL): obs_catalog_tables
 * Timestamp: 1727000000001 (Cardinality module range 1727*)
 *
 * Registry of every signal table governed by the unified cardinality
 * observability service — one row per ClickHouse signal table (OTLP-native and
 * every TFO-Agent collector capability), tagged with the collector capability
 * that feeds it. Platform-global catalog rows carry organization_id = NULL.
 */
export class CreateObsCatalogTablesTable1727000000001 implements MigrationInterface {
  name = 'CreateObsCatalogTablesTable1727000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS obs_catalog_tables (
        id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id      UUID,
        table_name           VARCHAR(255) NOT NULL,
        signal_type          VARCHAR(50) NOT NULL,
        collector_capability VARCHAR(100) NOT NULL,
        engine               VARCHAR(50) NOT NULL DEFAULT 'clickhouse',
        module               VARCHAR(100),
        retention_owner      VARCHAR(100),
        is_materialized_view BOOLEAN NOT NULL DEFAULT false,
        is_planned           BOOLEAN NOT NULL DEFAULT false,
        description          TEXT,
        metadata             JSONB,
        is_active            BOOLEAN NOT NULL DEFAULT true,
        created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at           TIMESTAMPTZ
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_tables_organization_id ON obs_catalog_tables (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_tables_signal_type ON obs_catalog_tables (signal_type)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_tables_collector_capability ON obs_catalog_tables (collector_capability)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_obs_catalog_tables_table_name ON obs_catalog_tables (table_name)`,
    );
    // Org-scoped uniqueness for live (non-deleted) rows.
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS UQ_obs_catalog_tables_org_table ON obs_catalog_tables (organization_id, table_name) WHERE deleted_at IS NULL`,
    );
    // Platform-global (organization_id IS NULL) uniqueness for live rows.
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS UQ_obs_catalog_tables_platform_table ON obs_catalog_tables (table_name) WHERE organization_id IS NULL AND deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS UQ_obs_catalog_tables_platform_table`);
    await queryRunner.query(`DROP INDEX IF EXISTS UQ_obs_catalog_tables_org_table`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_tables_table_name`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_tables_collector_capability`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_tables_signal_type`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_obs_catalog_tables_organization_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS obs_catalog_tables`);
  }
}
