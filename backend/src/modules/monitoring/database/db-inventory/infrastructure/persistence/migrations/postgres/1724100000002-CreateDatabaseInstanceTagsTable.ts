import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDatabaseInstanceTagsTable1724100000002 implements MigrationInterface {
  name = 'CreateDatabaseInstanceTagsTable1724100000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE database_instance_tags (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        instance_id UUID NOT NULL REFERENCES database_instances(id) ON DELETE CASCADE,
        key VARCHAR(100) NOT NULL,
        value VARCHAR(255) NOT NULL,
        CONSTRAINT uq_instance_tag_key UNIQUE (instance_id, key)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_db_instance_tags_instance ON database_instance_tags(instance_id)`);
    await queryRunner.query(`CREATE INDEX idx_db_instance_tags_key_value ON database_instance_tags(key, value)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS database_instance_tags`);
  }
}
