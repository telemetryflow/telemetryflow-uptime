import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cardinality Migration (PostgreSQL): cardinality_changes
 * Timestamp: 1727000000005 (Cardinality module range 1727*)
 *
 * Audited DDL change log for tier moves: before/after tier, cost estimate vs
 * actual, approver, and rollback pointer. Every tier change is privileged and
 * recorded here (cardinality:manage, Administrator+).
 */
export class CreateCardinalityChangesTable1727000000005 implements MigrationInterface {
  name = 'CreateCardinalityChangesTable1727000000005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS cardinality_changes (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id   UUID NOT NULL,
        catalog_column_id UUID,
        table_name        VARCHAR(255) NOT NULL,
        column_name       VARCHAR(255) NOT NULL,
        before_tier       VARCHAR(10),
        after_tier        VARCHAR(10),
        cost_estimate     JSONB,
        cost_actual       JSONB,
        status            VARCHAR(20) NOT NULL DEFAULT 'proposed',
        approved_by       UUID,
        rollback_pointer  UUID,
        applied_at        TIMESTAMPTZ,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at        TIMESTAMPTZ,
        CONSTRAINT FK_cardinality_changes_column
          FOREIGN KEY (catalog_column_id) REFERENCES obs_catalog_columns (id) ON DELETE SET NULL,
        CONSTRAINT FK_cardinality_changes_rollback
          FOREIGN KEY (rollback_pointer) REFERENCES cardinality_changes (id) ON DELETE SET NULL
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_cardinality_changes_organization_id ON cardinality_changes (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_cardinality_changes_catalog_column_id ON cardinality_changes (catalog_column_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_cardinality_changes_status ON cardinality_changes (status)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_cardinality_changes_table_column ON cardinality_changes (table_name, column_name)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_cardinality_changes_table_column`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_cardinality_changes_status`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_cardinality_changes_catalog_column_id`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_cardinality_changes_organization_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS cardinality_changes`);
  }
}
