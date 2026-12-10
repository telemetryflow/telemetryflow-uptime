import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — Metrics Table
 *
 * Stores raw time-series metrics for RDS PostgreSQL instances from
 * multiple sources: CloudWatch, Enhanced Monitoring, and agent.
 *
 * TTL: 90 days (raw data — rolled up into _1m / _1h / _1d aggregates).
 */
export class CreateRdsPostgresMetricsTable1724012000010 extends BaseClickHouseMigration {
  name = "CreateRdsPostgresMetricsTable1724012000010";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_postgresql_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_postgresql_metrics (
          timestamp       DateTime64(3),
          organization_id String,
          instance_id     String,
          metric_name     LowCardinality(String),
          metric_value    Float64,
          source          LowCardinality(String),
          labels          Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_rds_pg_metrics_timestamp",    column: "timestamp",       type: "minmax" },
      { name: "idx_rds_pg_metrics_instance_id",   column: "instance_id",     type: "bloom_filter" },
      { name: "idx_rds_pg_metrics_metric_name",   column: "metric_name",     type: "set(64)" },
      { name: "idx_rds_pg_metrics_source",        column: "source",          type: "set(16)" },
      { name: "idx_rds_pg_metrics_org_id",        column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_rds_postgresql_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_rds_postgresql_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_rds_postgresql_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_rds_postgresql_metrics`,
    });
    this.log("db_rds_postgresql_metrics table dropped");
  }
}
