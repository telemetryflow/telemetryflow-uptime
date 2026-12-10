import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Service Map Migration: Create Infra Health Table
 * Timestamp: 1720000000003 (Service Map module range)
 *
 * Stores the latest health probe result per platform infrastructure service
 * (PostgreSQL, ClickHouse, Redis Cache, Redis BullMQ, NATS).
 * Rows are upserted every ~30 seconds by InfraHealthProbeService.
 */
export class CreateInfraHealthTable1720000000003 implements MigrationInterface {
  name = "CreateInfraHealthTable1720000000003";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE service_map_infra_health (
        service_key   VARCHAR(100)           NOT NULL,
        status        VARCHAR(20)            NOT NULL DEFAULT 'unknown',
        latency_ms    DECIMAL(10, 2),
        error_message TEXT,
        checked_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (service_key)
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_infra_health_checked_at ON service_map_infra_health(checked_at)`,
    );

    // Seed rows so the topology handler always has a result to read
    await queryRunner.query(`
      INSERT INTO service_map_infra_health (service_key, status)
      VALUES
        ('postgres',      'unknown'),
        ('clickhouse',    'unknown'),
        ('redis-cache',   'unknown'),
        ('redis-bullmq',  'unknown'),
        ('nats',          'unknown')
      ON CONFLICT (service_key) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS service_map_infra_health`);
  }
}
