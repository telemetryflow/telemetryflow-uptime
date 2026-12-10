import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDatabaseInstancesTable1724001000001 implements MigrationInterface {
  name = 'CreateDatabaseInstancesTable1724001000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS db_pg_instances (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        display_name VARCHAR(255),
        type VARCHAR(50) DEFAULT 'postgresql',
        host VARCHAR(500) NOT NULL,
        port INTEGER NOT NULL,
        version VARCHAR(50),
        provider VARCHAR(50),
        region VARCHAR(100),
        status VARCHAR(20) DEFAULT 'unknown',
        connection_config JSONB DEFAULT '{}',
        collection_config JSONB DEFAULT '{}',
        last_seen_at TIMESTAMPTZ,
        metadata JSONB,
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_db_pg_instances_org_status ON db_pg_instances(organization_id, status)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_db_pg_instances_org_type ON db_pg_instances(organization_id, provider)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_db_pg_instances_last_seen ON db_pg_instances(last_seen_at)`);

    // Update timestamp trigger
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_db_pg_instances_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_db_pg_instances_updated_at
      BEFORE UPDATE ON db_pg_instances
      FOR EACH ROW EXECUTE FUNCTION update_db_pg_instances_timestamp()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER IF EXISTS trigger_db_pg_instances_updated_at ON db_pg_instances`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS update_db_pg_instances_timestamp()`);
    await queryRunner.query(`DROP TABLE IF EXISTS db_pg_instances`);
  }
}
