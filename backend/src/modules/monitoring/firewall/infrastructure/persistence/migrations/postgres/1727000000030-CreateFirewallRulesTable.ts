import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFirewallRulesTable1727000000030 implements MigrationInterface {
  name = 'CreateFirewallRulesTable1727000000030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE firewall_rules (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        device_id UUID NOT NULL,
        rule_name VARCHAR(255) NOT NULL,
        seq INTEGER NOT NULL DEFAULT 0,
        source VARCHAR(255) NOT NULL DEFAULT 'any',
        destination VARCHAR(255) NOT NULL DEFAULT 'any',
        service VARCHAR(255) NOT NULL DEFAULT 'any',
        action VARCHAR(10) NOT NULL DEFAULT 'allow',
        enabled BOOLEAN NOT NULL DEFAULT true,
        hit_count BIGINT NOT NULL DEFAULT 0,
        unused BOOLEAN NOT NULL DEFAULT false,
        shadowed BOOLEAN NOT NULL DEFAULT false,
        shadowed_by UUID,
        permissive BOOLEAN NOT NULL DEFAULT false,
        duplicate BOOLEAN NOT NULL DEFAULT false,
        last_hit_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_fw_rule_device FOREIGN KEY (device_id)
          REFERENCES firewall_devices(id) ON DELETE CASCADE,
        CONSTRAINT chk_fw_rule_action CHECK (action IN ('allow', 'deny', 'drop'))
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_fw_rules_org ON firewall_rules(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_fw_rules_device ON firewall_rules(device_id)`);
    await queryRunner.query(`CREATE INDEX idx_fw_rules_org_device ON firewall_rules(organization_id, device_id)`);
    await queryRunner.query(`CREATE INDEX idx_fw_rules_seq ON firewall_rules(device_id, seq)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS firewall_rules`);
  }
}
