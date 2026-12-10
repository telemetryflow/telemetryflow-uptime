import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Service Map Migration: Create Service Metrics Table
 * Timestamp: 1720000000002
 *
 * Creates table for:
 * - service_map_metrics: Time-series health metrics
 */
export class CreateServiceMapMetricsTable1720000000002
  implements MigrationInterface
{
  name = "CreateServiceMapMetricsTable1720000000002";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create service_map_metrics table
    await queryRunner.query(`
      CREATE TABLE service_map_metrics (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        service_id UUID NOT NULL,
        health_score DECIMAL(5, 2) NOT NULL,
        uptime DECIMAL(5, 2) NOT NULL,
        avg_latency DECIMAL(10, 2) NOT NULL,
        error_rate DECIMAL(5, 2) NOT NULL,
        request_rate DECIMAL(10, 2) NOT NULL,
        timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
        organization_id UUID NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_service FOREIGN KEY (service_id) 
          REFERENCES service_map_services(id) ON DELETE CASCADE
      )
    `);

    // Create indexes for service_map_metrics
    await queryRunner.query(
      `CREATE INDEX idx_metrics_service ON service_map_metrics(service_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_metrics_service_time ON service_map_metrics(service_id, timestamp DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_metrics_org ON service_map_metrics(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_metrics_timestamp ON service_map_metrics(timestamp)`,
    );

    // Create partitioning function for time-series data (optional, for large scale)
    await queryRunner.query(`
      COMMENT ON TABLE service_map_metrics IS 
      'Time-series metrics table. Consider partitioning by timestamp for large datasets.'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS service_map_metrics`);
  }
}
