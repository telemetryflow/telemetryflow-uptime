import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Network Map Migration: Create Network Traffic Table
 * Timestamp: 1721000000002
 *
 * Creates table for:
 * - network_map_traffic: Time-series traffic metrics
 */
export class CreateNetworkMapTrafficTable1721000000002
  implements MigrationInterface
{
  name = "CreateNetworkMapTrafficTable1721000000002";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create network_map_traffic table
    await queryRunner.query(`
      CREATE TABLE network_map_traffic (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        node_id UUID NOT NULL,
        cpu_usage DECIMAL(5, 2),
        memory_usage DECIMAL(5, 2),
        disk_usage DECIMAL(5, 2),
        network_in DECIMAL(15, 2),
        network_out DECIMAL(15, 2),
        active_connections INTEGER,
        request_rate DECIMAL(10, 2),
        error_rate DECIMAL(5, 2),
        timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
        organization_id UUID NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_node FOREIGN KEY (node_id) 
          REFERENCES network_map_nodes(id) ON DELETE CASCADE
      )
    `);

    // Create indexes for network_map_traffic
    await queryRunner.query(
      `CREATE INDEX idx_traffic_node ON network_map_traffic(node_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_traffic_node_time ON network_map_traffic(node_id, timestamp DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_traffic_org ON network_map_traffic(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_traffic_timestamp ON network_map_traffic(timestamp)`,
    );

    // Create partitioning function for time-series data (optional, for large scale)
    await queryRunner.query(`
      COMMENT ON TABLE network_map_traffic IS 
      'Time-series traffic metrics table. Consider partitioning by timestamp for large datasets.'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_map_traffic`);
  }
}
