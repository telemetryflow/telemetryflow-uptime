import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the qan_instance_configs table.
 *
 * Maps each database_instances row to a dedicated Query Analytics (QAN)
 * monitoring configuration. Previously QAN toggles lived only inside the
 * unstructured database_instances.collection_config JSONB column and were
 * never read by code. This dedicated table makes QAN config a first-class,
 * queryable, validated entity with FK + soft-delete + indexes.
 *
 * Relationship: 1:1 with database_instances (UNIQUE instance_id).
 */
export class CreateQanInstanceConfigs1724300000001 implements MigrationInterface {
  name = 'CreateQanInstanceConfigs1724300000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS qan_instance_configs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        instance_id UUID NOT NULL,
        organization_id UUID NOT NULL,
        enabled BOOLEAN NOT NULL DEFAULT true,
        capture_interval_seconds INTEGER NOT NULL DEFAULT 60,
        max_query_length INTEGER NOT NULL DEFAULT 65536,
        ignore_databases TEXT[] NOT NULL DEFAULT '{}',
        ignore_users TEXT[] NOT NULL DEFAULT '{}',
        ignore_query_patterns TEXT[] NOT NULL DEFAULT '{}',
        retention_days INTEGER NOT NULL DEFAULT 30,
        metadata JSONB NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT uq_qan_instance UNIQUE (instance_id),
        CONSTRAINT fk_qan_instance_configs_instance
          FOREIGN KEY (instance_id) REFERENCES database_instances(id) ON DELETE CASCADE,
        CONSTRAINT chk_qan_capture_interval CHECK (capture_interval_seconds >= 10 AND capture_interval_seconds <= 3600),
        CONSTRAINT chk_qan_max_query_length CHECK (max_query_length >= 256 AND max_query_length <= 10485760),
        CONSTRAINT chk_qan_retention CHECK (retention_days >= 1 AND retention_days <= 730)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_qan_configs_org ON qan_instance_configs(organization_id) WHERE deleted_at IS NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_qan_configs_org_enabled ON qan_instance_configs(organization_id, enabled) WHERE deleted_at IS NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_qan_configs_instance ON qan_instance_configs(instance_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_qan_configs_instance`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_qan_configs_org_enabled`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_qan_configs_org`);
    await queryRunner.query(`DROP TABLE IF EXISTS qan_instance_configs`);
  }
}
