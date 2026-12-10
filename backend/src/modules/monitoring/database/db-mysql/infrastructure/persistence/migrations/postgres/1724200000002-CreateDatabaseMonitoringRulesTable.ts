import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateDatabaseMonitoringRulesTable1724200000002 implements MigrationInterface {
  name = "CreateDatabaseMonitoringRulesTable1724200000002";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS database_monitoring_rules (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        instance_id UUID NOT NULL REFERENCES database_instances(id),
        metric_name VARCHAR(255) NOT NULL,
        operator VARCHAR(20) NOT NULL DEFAULT 'gt',
        threshold DOUBLE PRECISION NOT NULL,
        duration_seconds INTEGER DEFAULT 0,
        severity VARCHAR(20) NOT NULL DEFAULT 'warning',
        enabled BOOLEAN DEFAULT false,
        notification_channel_ids UUID[] DEFAULT '{}',
        cooldown_seconds INTEGER DEFAULT 300,
        last_triggered_at TIMESTAMPTZ,
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_db_rules_instance ON database_monitoring_rules(instance_id, enabled)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_db_rules_org ON database_monitoring_rules(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_db_rules_severity ON database_monitoring_rules(severity)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS database_monitoring_rules`);
  }
}
