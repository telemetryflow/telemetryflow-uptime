import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cardinality Migration (PostgreSQL): agent_dimension_policies
 * Timestamp: 1727000000003 (Cardinality module range 1727*)
 *
 * Per capability × org dimension policies pushed to the TFO-Agent collectors:
 * dimension allowlists, per-dimension caps, and normalization rules (digest
 * normalization, URL bucketing, label drop-lists), with versioned rollout.
 */
export class CreateAgentDimensionPoliciesTable1727000000003 implements MigrationInterface {
  name = 'CreateAgentDimensionPoliciesTable1727000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS agent_dimension_policies (
        id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id      UUID NOT NULL,
        collector_capability VARCHAR(100) NOT NULL,
        allowlist            JSONB,
        caps                 JSONB,
        normalization_rules  JSONB,
        version              INTEGER NOT NULL DEFAULT 1,
        rollout_status       VARCHAR(20) NOT NULL DEFAULT 'pending',
        is_active            BOOLEAN NOT NULL DEFAULT true,
        created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at           TIMESTAMPTZ
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_agent_dimension_policies_organization_id ON agent_dimension_policies (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_agent_dimension_policies_org_capability ON agent_dimension_policies (organization_id, collector_capability)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_agent_dimension_policies_rollout_status ON agent_dimension_policies (rollout_status)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS UQ_agent_dimension_policies_org_capability_version ON agent_dimension_policies (organization_id, collector_capability, version) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS UQ_agent_dimension_policies_org_capability_version`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_agent_dimension_policies_rollout_status`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_agent_dimension_policies_org_capability`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_agent_dimension_policies_organization_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS agent_dimension_policies`);
  }
}
