import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Network Map Migration: Create Network Map Tables
 * Timestamp: 1721000000001 (Network Map module range)
 *
 * Creates tables for:
 * - network_map_nodes: Network node configurations
 * - network_map_connections: Network connections
 */
export class CreateNetworkMapTables1721000000001
  implements MigrationInterface
{
  name = "CreateNetworkMapTables1721000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create node_type enum
    await queryRunner.query(`
      CREATE TYPE node_type AS ENUM (
        'server',
        'container',
        'pod',
        'vm',
        'load_balancer',
        'gateway',
        'firewall',
        'router',
        'switch'
      )
    `);

    // Create node_status enum
    await queryRunner.query(`
      CREATE TYPE node_status AS ENUM (
        'online',
        'offline',
        'degraded',
        'unknown'
      )
    `);

    // Create connection_type enum
    await queryRunner.query(`
      CREATE TYPE connection_type AS ENUM (
        'tcp',
        'udp',
        'http',
        'https',
        'grpc',
        'websocket'
      )
    `);

    // Create connection_status enum
    await queryRunner.query(`
      CREATE TYPE connection_status AS ENUM (
        'established',
        'listening',
        'closed',
        'failed'
      )
    `);

    // Create network_map_nodes table
    await queryRunner.query(`
      CREATE TABLE network_map_nodes (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        type node_type NOT NULL,
        status node_status DEFAULT 'unknown',
        ip_address VARCHAR(45),
        hostname VARCHAR(255),
        port INTEGER,
        namespace VARCHAR(255),
        cluster VARCHAR(255),
        region VARCHAR(100),
        zone VARCHAR(100),
        tags JSONB DEFAULT '[]',
        metadata JSONB,
        organization_id UUID NOT NULL,
        workspace_id UUID,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP WITH TIME ZONE
      )
    `);

    // Create indexes for network_map_nodes
    await queryRunner.query(
      `CREATE INDEX idx_nodes_org ON network_map_nodes(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_nodes_workspace ON network_map_nodes(workspace_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_nodes_type ON network_map_nodes(type)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_nodes_status ON network_map_nodes(status)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_nodes_ip ON network_map_nodes(ip_address)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_nodes_cluster ON network_map_nodes(cluster)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_nodes_namespace ON network_map_nodes(namespace)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_nodes_org_status ON network_map_nodes(organization_id, status)`,
    );

    // Create network_map_connections table
    await queryRunner.query(`
      CREATE TABLE network_map_connections (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        source_node_id UUID NOT NULL,
        target_node_id UUID NOT NULL,
        type connection_type NOT NULL,
        status connection_status DEFAULT 'established',
        source_port INTEGER,
        target_port INTEGER,
        protocol VARCHAR(50),
        bandwidth DECIMAL(15, 2),
        latency DECIMAL(10, 2),
        packet_loss DECIMAL(5, 2),
        metadata JSONB,
        organization_id UUID NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP WITH TIME ZONE,
        CONSTRAINT fk_source_node FOREIGN KEY (source_node_id) 
          REFERENCES network_map_nodes(id) ON DELETE CASCADE,
        CONSTRAINT fk_target_node FOREIGN KEY (target_node_id) 
          REFERENCES network_map_nodes(id) ON DELETE CASCADE
      )
    `);

    // Create indexes for network_map_connections
    await queryRunner.query(
      `CREATE INDEX idx_connections_source ON network_map_connections(source_node_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_connections_target ON network_map_connections(target_node_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_connections_org ON network_map_connections(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_connections_status ON network_map_connections(status)`,
    );

    // Create update timestamp trigger
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_network_map_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_nodes_updated_at
      BEFORE UPDATE ON network_map_nodes
      FOR EACH ROW EXECUTE FUNCTION update_network_map_timestamp()
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_connections_updated_at
      BEFORE UPDATE ON network_map_connections
      FOR EACH ROW EXECUTE FUNCTION update_network_map_timestamp()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop triggers
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_connections_updated_at ON network_map_connections`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_nodes_updated_at ON network_map_nodes`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_network_map_timestamp()`,
    );

    // Drop tables
    await queryRunner.query(`DROP TABLE IF EXISTS network_map_connections`);
    await queryRunner.query(`DROP TABLE IF EXISTS network_map_nodes`);

    // Drop enums
    await queryRunner.query(`DROP TYPE IF EXISTS connection_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS connection_type`);
    await queryRunner.query(`DROP TYPE IF EXISTS node_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS node_type`);
  }
}
