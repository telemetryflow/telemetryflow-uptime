import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkDeviceTemplatesTable1726000000040 implements MigrationInterface {
  name = 'CreateNetworkDeviceTemplatesTable1726000000040';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_device_templates (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID,
        vendor VARCHAR(100) NOT NULL,
        model_pattern VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        sensor_bundle JSONB NOT NULL DEFAULT '[]',
        is_builtin BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_net_templates_org ON network_device_templates(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_templates_vendor ON network_device_templates(vendor)`);
    await queryRunner.query(`CREATE INDEX idx_net_templates_builtin ON network_device_templates(is_builtin)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_device_templates`);
  }
}
