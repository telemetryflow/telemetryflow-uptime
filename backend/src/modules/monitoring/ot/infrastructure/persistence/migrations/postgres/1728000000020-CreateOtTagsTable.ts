import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOtTagsTable1728000000020 implements MigrationInterface {
  name = 'CreateOtTagsTable1728000000020';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ot_tags (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        device_id UUID NOT NULL,
        tag_name VARCHAR(255) NOT NULL,
        address VARCHAR(255) NOT NULL,
        data_type VARCHAR(50) NOT NULL,
        unit VARCHAR(50),
        min_value DOUBLE PRECISION,
        max_value DOUBLE PRECISION,
        last_value DOUBLE PRECISION,
        last_quality VARCHAR(20) NOT NULL DEFAULT 'good',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_ot_tags_device FOREIGN KEY (device_id) REFERENCES ot_devices(id) ON DELETE CASCADE,
        CONSTRAINT chk_ot_tag_quality CHECK (last_quality IN ('good','bad','uncertain'))
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_ot_tags_org ON ot_tags(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_tags_device ON ot_tags(device_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_tags_org_device ON ot_tags(organization_id, device_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_tags_quality ON ot_tags(last_quality)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS ot_tags`);
  }
}
