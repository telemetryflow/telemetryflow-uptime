import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkDevicesTable1721600000010 implements MigrationInterface {
  name = 'CreateNetworkDevicesTable1721600000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_devices (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        display_name VARCHAR(255),
        type VARCHAR(50) NOT NULL,
        vendor VARCHAR(100) NOT NULL,
        model VARCHAR(255),
        firmware_version VARCHAR(100),
        serial_number VARCHAR(255),
        ip_address VARCHAR(45) NOT NULL,
        management_ip VARCHAR(45),
        hostname VARCHAR(255),
        connection_protocol VARCHAR(20) DEFAULT 'snmp-v2c',
        port INTEGER,
        location VARCHAR(255),
        site VARCHAR(100),
        rack VARCHAR(100),
        environment VARCHAR(50),
        provider VARCHAR(50) DEFAULT 'on-premise',
        region VARCHAR(100),
        status VARCHAR(20) DEFAULT 'unknown',
        connection_config JSONB DEFAULT '{}',
        collection_config JSONB DEFAULT '{}',
        metadata JSONB DEFAULT '{}',
        last_seen_at TIMESTAMPTZ,
        last_error TEXT,
        error_count INTEGER DEFAULT 0,
        maintenance_until TIMESTAMPTZ,
        agent_id VARCHAR(255),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT uq_net_device_org_name UNIQUE (organization_id, name)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_net_devices_org ON network_devices(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_devices_type ON network_devices(type)`);
    await queryRunner.query(`CREATE INDEX idx_net_devices_status ON network_devices(status)`);
    await queryRunner.query(`CREATE INDEX idx_net_devices_site ON network_devices(site)`);
    await queryRunner.query(`CREATE INDEX idx_net_devices_environment ON network_devices(environment)`);
    await queryRunner.query(`CREATE INDEX idx_net_devices_ip ON network_devices(ip_address)`);
    await queryRunner.query(`CREATE INDEX idx_net_devices_org_status ON network_devices(organization_id, status)`);
    await queryRunner.query(`CREATE INDEX idx_net_devices_org_type ON network_devices(organization_id, type)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_devices`);
  }
}
