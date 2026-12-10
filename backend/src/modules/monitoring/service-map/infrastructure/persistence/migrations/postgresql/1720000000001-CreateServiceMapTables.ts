import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Service Map Migration: Create Service Map Tables
 * Timestamp: 1720000000001 (Service Map module range)
 *
 * Creates tables for:
 * - service_map_services: Service configurations
 * - service_map_dependencies: Service relationships
 */
export class CreateServiceMapTables1720000000001
  implements MigrationInterface
{
  name = "CreateServiceMapTables1720000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create service_type enum
    await queryRunner.query(`
      CREATE TYPE service_type AS ENUM (
        'api',
        'database',
        'cache',
        'queue',
        'external',
        'frontend',
        'backend',
        'microservice'
      )
    `);

    // Create service_status enum
    await queryRunner.query(`
      CREATE TYPE service_status AS ENUM (
        'healthy',
        'degraded',
        'down',
        'unknown'
      )
    `);

    // Create dependency_type enum
    await queryRunner.query(`
      CREATE TYPE dependency_type AS ENUM (
        'sync',
        'async',
        'database',
        'cache',
        'queue'
      )
    `);

    // Create dependency_status enum
    await queryRunner.query(`
      CREATE TYPE dependency_status AS ENUM (
        'active',
        'inactive',
        'failed'
      )
    `);

    // Create service_map_services table
    await queryRunner.query(`
      CREATE TABLE service_map_services (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        type service_type NOT NULL,
        status service_status DEFAULT 'unknown',
        version VARCHAR(100),
        description TEXT,
        endpoint TEXT,
        namespace VARCHAR(255),
        environment VARCHAR(100),
        tags JSONB DEFAULT '[]',
        metadata JSONB,
        organization_id UUID NOT NULL,
        workspace_id UUID,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP WITH TIME ZONE
      )
    `);

    // Create indexes for service_map_services
    await queryRunner.query(
      `CREATE INDEX idx_services_org ON service_map_services(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_services_workspace ON service_map_services(workspace_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_services_type ON service_map_services(type)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_services_status ON service_map_services(status)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_services_namespace ON service_map_services(namespace)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_services_environment ON service_map_services(environment)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_services_org_status ON service_map_services(organization_id, status)`,
    );

    // Create service_map_dependencies table
    await queryRunner.query(`
      CREATE TABLE service_map_dependencies (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        source_service_id UUID NOT NULL,
        target_service_id UUID NOT NULL,
        type dependency_type NOT NULL,
        status dependency_status DEFAULT 'active',
        protocol VARCHAR(50),
        latency_ms DECIMAL(10, 2),
        error_rate DECIMAL(5, 2),
        request_rate DECIMAL(10, 2),
        metadata JSONB,
        organization_id UUID NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP WITH TIME ZONE,
        CONSTRAINT fk_source_service FOREIGN KEY (source_service_id) 
          REFERENCES service_map_services(id) ON DELETE CASCADE,
        CONSTRAINT fk_target_service FOREIGN KEY (target_service_id) 
          REFERENCES service_map_services(id) ON DELETE CASCADE
      )
    `);

    // Create indexes for service_map_dependencies
    await queryRunner.query(
      `CREATE INDEX idx_dependencies_source ON service_map_dependencies(source_service_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_dependencies_target ON service_map_dependencies(target_service_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_dependencies_org ON service_map_dependencies(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_dependencies_status ON service_map_dependencies(status)`,
    );

    // Create update timestamp trigger
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_service_map_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_services_updated_at
      BEFORE UPDATE ON service_map_services
      FOR EACH ROW EXECUTE FUNCTION update_service_map_timestamp()
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_dependencies_updated_at
      BEFORE UPDATE ON service_map_dependencies
      FOR EACH ROW EXECUTE FUNCTION update_service_map_timestamp()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop triggers
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_dependencies_updated_at ON service_map_dependencies`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_services_updated_at ON service_map_services`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_service_map_timestamp()`,
    );

    // Drop tables
    await queryRunner.query(`DROP TABLE IF EXISTS service_map_dependencies`);
    await queryRunner.query(`DROP TABLE IF EXISTS service_map_services`);

    // Drop enums
    await queryRunner.query(`DROP TYPE IF EXISTS dependency_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS dependency_type`);
    await queryRunner.query(`DROP TYPE IF EXISTS service_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS service_type`);
  }
}
