import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDynamodbTablesTable1724101000001 implements MigrationInterface {
  name = 'CreateDynamodbTablesTable1724101000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS db_dynamodb_tables (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        display_name VARCHAR(255),
        instance_id UUID NOT NULL,
        region VARCHAR(100) NOT NULL,
        table_arn VARCHAR(500),
        table_status VARCHAR(50) DEFAULT 'CREATING',
        billing_mode VARCHAR(50) DEFAULT 'PAY_PER_REQUEST',
        table_class VARCHAR(50) DEFAULT 'STANDARD',
        item_count BIGINT DEFAULT 0,
        size_bytes BIGINT DEFAULT 0,
        key_schema JSONB DEFAULT '[]',
        attribute_definitions JSONB DEFAULT '[]',
        gsi_config JSONB DEFAULT '[]',
        lsi_config JSONB DEFAULT '[]',
        replica_regions JSONB DEFAULT '[]',
        auto_scaling_config JSONB DEFAULT '{}',
        stream_enabled BOOLEAN DEFAULT FALSE,
        stream_arn VARCHAR(500),
        stream_view_type VARCHAR(50),
        sse_enabled BOOLEAN DEFAULT FALSE,
        point_in_time_recovery BOOLEAN DEFAULT FALSE,
        ttl_enabled BOOLEAN DEFAULT FALSE,
        ttl_attribute VARCHAR(255),
        tags JSONB DEFAULT '{}',
        provider VARCHAR(50) DEFAULT 'aws-dynamodb',
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        last_seen_at TIMESTAMPTZ,
        metadata JSONB,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,

        CONSTRAINT fk_dynamodb_tables_instance
          FOREIGN KEY (instance_id)
          REFERENCES database_instances(id)
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_dynamodb_tables_unique
        ON db_dynamodb_tables(tenant_id, instance_id, region, name)
        WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_dynamodb_tables_org_workspace ON db_dynamodb_tables(organization_id, workspace_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_dynamodb_tables_instance ON db_dynamodb_tables(instance_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_dynamodb_tables_region ON db_dynamodb_tables(region)`);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_db_dynamodb_tables_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_db_dynamodb_tables_updated_at
      BEFORE UPDATE ON db_dynamodb_tables
      FOR EACH ROW EXECUTE FUNCTION update_db_dynamodb_tables_timestamp()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER IF EXISTS trigger_db_dynamodb_tables_updated_at ON db_dynamodb_tables`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS update_db_dynamodb_tables_timestamp()`);
    await queryRunner.query(`DROP TABLE IF EXISTS db_dynamodb_tables`);
  }
}
