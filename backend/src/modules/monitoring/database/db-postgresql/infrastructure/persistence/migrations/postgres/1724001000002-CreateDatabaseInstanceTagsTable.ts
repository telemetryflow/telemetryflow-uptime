import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDatabaseInstanceTagsTable1724001000002 implements MigrationInterface {
  name = 'CreateDatabaseInstanceTagsTable1724001000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS db_pg_instance_tags (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        instance_id UUID NOT NULL,
        key VARCHAR(255) NOT NULL,
        value VARCHAR(1024),
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_db_pg_instance_tags_instance
          FOREIGN KEY (instance_id) REFERENCES db_pg_instances(id) ON DELETE CASCADE,
        CONSTRAINT uq_db_pg_instance_tags_instance_key UNIQUE (instance_id, key)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_db_pg_instance_tags_instance ON db_pg_instance_tags(instance_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_db_pg_instance_tags_key ON db_pg_instance_tags(key)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS db_pg_instance_tags`);
  }
}
