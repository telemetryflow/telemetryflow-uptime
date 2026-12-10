import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOtAssetsTable1728000000030 implements MigrationInterface {
  name = 'CreateOtAssetsTable1728000000030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ot_assets (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        device_id UUID,
        ip_address VARCHAR(45) NOT NULL,
        vendor VARCHAR(100),
        model VARCHAR(100),
        firmware VARCHAR(100),
        protocol VARCHAR(30),
        discovered_via VARCHAR(100),
        first_seen_at TIMESTAMPTZ,
        last_seen_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_ot_assets_device FOREIGN KEY (device_id) REFERENCES ot_devices(id) ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_ot_assets_org ON ot_assets(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_assets_device ON ot_assets(device_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_assets_org_ip ON ot_assets(organization_id, ip_address)`);
    await queryRunner.query(`CREATE INDEX idx_ot_assets_vendor ON ot_assets(vendor)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS ot_assets`);
  }
}
