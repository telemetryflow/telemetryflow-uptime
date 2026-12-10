import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Network Map Migration: Create network_map_paths Table
 * Timestamp: 1721000000004
 *
 * Stores traceroute / synthetic path monitoring results.
 * Each row represents a source→destination path with full hop detail
 * and a rolling 1h timeline of latency/reachability checks.
 */
export class CreateNetworkMapPaths1721000000004 implements MigrationInterface {
  name = "CreateNetworkMapPaths1721000000004";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_map_paths (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        source_node_id UUID,
        destination_node_id UUID,
        source_label VARCHAR(255) NOT NULL,
        destination_label VARCHAR(255) NOT NULL,
        source_ip VARCHAR(45),
        destination_ip VARCHAR(45),
        hops JSONB NOT NULL DEFAULT '[]',
        latency_min DECIMAL(10,2) NOT NULL DEFAULT 0,
        latency_max DECIMAL(10,2) NOT NULL DEFAULT 0,
        latency_avg DECIMAL(10,2) NOT NULL DEFAULT 0,
        packet_loss_pct DECIMAL(5,2) NOT NULL DEFAULT 0,
        timeline JSONB NOT NULL DEFAULT '[]',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        last_checked_at TIMESTAMP WITH TIME ZONE,
        organization_id UUID NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_paths_org ON network_map_paths(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_paths_src_dst ON network_map_paths(source_ip, destination_ip)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_paths_src_node ON network_map_paths(source_node_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_paths_dst_node ON network_map_paths(destination_node_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_paths_active ON network_map_paths(is_active)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_map_paths`);
  }
}
