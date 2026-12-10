import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkMonitoringRulesTable1721600000030 implements MigrationInterface {
  name = 'CreateNetworkMonitoringRulesTable1721600000030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_monitoring_rules (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        device_id UUID NOT NULL REFERENCES network_devices(id) ON DELETE CASCADE,
        metric VARCHAR(100) NOT NULL,
        operator VARCHAR(20) NOT NULL,
        threshold FLOAT NOT NULL,
        severity VARCHAR(20) DEFAULT 'warning',
        enabled BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_net_rules_device ON network_monitoring_rules(device_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_monitoring_rules`);
  }
}
