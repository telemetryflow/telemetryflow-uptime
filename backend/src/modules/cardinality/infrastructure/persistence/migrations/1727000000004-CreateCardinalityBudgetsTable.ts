import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cardinality Migration (PostgreSQL): cardinality_budgets
 * Timestamp: 1727000000004 (Cardinality module range 1727*)
 *
 * Per org × signal cardinality budgets (soft/hard limits) and notify
 * thresholds. Enforced agent-side and at the OTLP ingest edge.
 */
export class CreateCardinalityBudgetsTable1727000000004 implements MigrationInterface {
  name = 'CreateCardinalityBudgetsTable1727000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS cardinality_budgets (
        id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id      UUID NOT NULL,
        signal_type          VARCHAR(50) NOT NULL,
        soft_limit           BIGINT,
        hard_limit           BIGINT,
        notify_threshold_pct NUMERIC(5,2) NOT NULL DEFAULT 80,
        is_active            BOOLEAN NOT NULL DEFAULT true,
        created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at           TIMESTAMPTZ
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_cardinality_budgets_organization_id ON cardinality_budgets (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_cardinality_budgets_signal_type ON cardinality_budgets (signal_type)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS UQ_cardinality_budgets_org_signal ON cardinality_budgets (organization_id, signal_type) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS UQ_cardinality_budgets_org_signal`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_cardinality_budgets_signal_type`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_cardinality_budgets_organization_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS cardinality_budgets`);
  }
}
