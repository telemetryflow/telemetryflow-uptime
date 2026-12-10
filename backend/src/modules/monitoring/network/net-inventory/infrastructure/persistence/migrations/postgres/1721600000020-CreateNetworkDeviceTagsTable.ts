import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkDeviceTagsTable1721600000020 implements MigrationInterface {
  name = 'CreateNetworkDeviceTagsTable1721600000020';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_device_tags (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        device_id UUID NOT NULL REFERENCES network_devices(id) ON DELETE CASCADE,
        key VARCHAR(100) NOT NULL,
        value VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_net_device_tags_device ON network_device_tags(device_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_device_tags`);
  }
}
