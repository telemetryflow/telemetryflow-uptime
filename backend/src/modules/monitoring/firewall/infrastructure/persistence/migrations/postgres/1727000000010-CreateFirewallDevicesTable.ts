import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFirewallDevicesTable1727000000010 implements MigrationInterface {
  name = 'CreateFirewallDevicesTable1727000000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE firewall_devices (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        tenant_id UUID,
        name VARCHAR(255) NOT NULL,
        vendor VARCHAR(100) NOT NULL,
        model VARCHAR(100),
        firmware VARCHAR(100),
        serial VARCHAR(100),
        mgmt_ip VARCHAR(45) NOT NULL,
        ha_status VARCHAR(20) NOT NULL DEFAULT 'unknown',
        status VARCHAR(20) NOT NULL DEFAULT 'unknown',
        last_seen_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT chk_fw_device_ha CHECK (ha_status IN ('active', 'passive', 'standalone', 'unknown')),
        CONSTRAINT chk_fw_device_status CHECK (status IN ('up', 'degraded', 'down', 'unknown'))
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_fw_devices_org ON firewall_devices(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_fw_devices_tenant ON firewall_devices(tenant_id)`);
    await queryRunner.query(`CREATE INDEX idx_fw_devices_vendor ON firewall_devices(vendor)`);
    await queryRunner.query(`CREATE INDEX idx_fw_devices_status ON firewall_devices(status)`);
    await queryRunner.query(`CREATE INDEX idx_fw_devices_org_status ON firewall_devices(organization_id, status)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS firewall_devices`);
  }
}
