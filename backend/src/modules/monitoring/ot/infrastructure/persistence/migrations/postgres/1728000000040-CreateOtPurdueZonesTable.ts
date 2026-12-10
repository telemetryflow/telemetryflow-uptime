import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOtPurdueZonesTable1728000000040 implements MigrationInterface {
  name = 'CreateOtPurdueZonesTable1728000000040';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ot_purdue_zones (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        name VARCHAR(255) NOT NULL,
        level SMALLINT NOT NULL DEFAULT 0,
        policy JSONB NOT NULL DEFAULT '{}'::jsonb,
        description TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT chk_ot_zone_level CHECK (level BETWEEN 0 AND 5)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_ot_purdue_zones_org ON ot_purdue_zones(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_ot_purdue_zones_org_level ON ot_purdue_zones(organization_id, level)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS ot_purdue_zones`);
  }
}
