import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDatabaseInstancesTable1724100000001 implements MigrationInterface {
  name = 'CreateDatabaseInstancesTable1724100000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE database_instances (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        display_name VARCHAR(255),
        type VARCHAR(50) NOT NULL,
        host VARCHAR(500) NOT NULL,
        port INTEGER NOT NULL,
        database_name VARCHAR(255),
        version VARCHAR(50),
        provider VARCHAR(50) DEFAULT 'self-hosted',
        region VARCHAR(100),
        environment VARCHAR(50),
        status VARCHAR(20) DEFAULT 'unknown',
        connection_config JSONB DEFAULT '{}',
        collection_config JSONB DEFAULT '{}',
        metadata JSONB DEFAULT '{}',
        last_seen_at TIMESTAMPTZ,
        last_error TEXT,
        error_count INTEGER DEFAULT 0,
        maintenance_until TIMESTAMPTZ,
        agent_id VARCHAR(255),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT uq_instance_host_port_db_type UNIQUE (organization_id, host, port, database_name, type),
        CONSTRAINT uq_instance_name_type UNIQUE (organization_id, name, type)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_db_instances_org ON database_instances(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_db_instances_type ON database_instances(type)`);
    await queryRunner.query(`CREATE INDEX idx_db_instances_status ON database_instances(status)`);
    await queryRunner.query(`CREATE INDEX idx_db_instances_provider ON database_instances(provider)`);
    await queryRunner.query(`CREATE INDEX idx_db_instances_environment ON database_instances(environment)`);
    await queryRunner.query(`CREATE INDEX idx_db_instances_org_status ON database_instances(organization_id, status)`);
    await queryRunner.query(`CREATE INDEX idx_db_instances_org_type ON database_instances(organization_id, type)`);
    await queryRunner.query(`CREATE INDEX idx_db_instances_last_seen ON database_instances(last_seen_at)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS database_instances`);
  }
}
