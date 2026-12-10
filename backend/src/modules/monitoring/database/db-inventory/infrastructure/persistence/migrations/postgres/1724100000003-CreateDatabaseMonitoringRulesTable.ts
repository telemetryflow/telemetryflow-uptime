import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDatabaseMonitoringRulesTable1724100000003 implements MigrationInterface {
  name = 'CreateDatabaseMonitoringRulesTable1724100000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE database_monitoring_rules (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        instance_id UUID NOT NULL REFERENCES database_instances(id) ON DELETE CASCADE,
        metric_name VARCHAR(255) NOT NULL,
        operator VARCHAR(10) NOT NULL,
        threshold FLOAT NOT NULL,
        duration_seconds INTEGER DEFAULT 60,
        severity VARCHAR(20) DEFAULT 'warning',
        enabled BOOLEAN DEFAULT true,
        notification_channel_ids UUID[] DEFAULT '{}',
        cooldown_seconds INTEGER DEFAULT 300,
        description TEXT,
        last_triggered_at TIMESTAMPTZ,
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_db_rules_instance ON database_monitoring_rules(instance_id)`);
    await queryRunner.query(`CREATE INDEX idx_db_rules_instance_enabled ON database_monitoring_rules(instance_id, enabled)`);
    await queryRunner.query(`CREATE INDEX idx_db_rules_org ON database_monitoring_rules(organization_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS database_monitoring_rules`);
  }
}
