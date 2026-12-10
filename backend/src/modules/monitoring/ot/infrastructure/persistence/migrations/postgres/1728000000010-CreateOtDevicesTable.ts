import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOtDevicesTable1728000000010 implements MigrationInterface {
  name = 'CreateOtDevicesTable1728000000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ot_devices (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        name VARCHAR(255) NOT NULL,
        protocol VARCHAR(30) NOT NULL DEFAULT 'other',
        vendor VARCHAR(100),
        model VARCHAR(100),
        firmware VARCHAR(100),
        ip_address VARCHAR(45) NOT NULL,
        purdue_level SMALLINT NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'unknown',
        last_seen_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT chk_ot_device_protocol CHECK (protocol IN ('modbus','opcua','profinet','bacnet','dnp3','iec104','sparkplug','ethernetip','other')),
        CONSTRAINT chk_ot_device_status CHECK (status IN ('up','degraded','down','unknown')),
        CONSTRAINT chk_ot_device_purdue CHECK (purdue_level BETWEEN 0 AND 5)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_ot_devices_org ON ot_devices(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_devices_workspace ON ot_devices(workspace_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_devices_protocol ON ot_devices(protocol)`);
    await queryRunner.query(`CREATE INDEX idx_ot_devices_status ON ot_devices(status)`);
    await queryRunner.query(`CREATE INDEX idx_ot_devices_org_status ON ot_devices(organization_id, status)`);
    await queryRunner.query(`CREATE INDEX idx_ot_devices_org_purdue ON ot_devices(organization_id, purdue_level)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS ot_devices`);
  }
}
