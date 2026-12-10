import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — Metrics Rollup Materialized View (1d)
 *
 * Creates the 1-day rollup target table and MV from raw db_rds_postgresql_metrics.
 * Uses SummingMergeTree engine with avg_value, min_value, max_value, sample_count.
 *
 * TTL: 365 days
 */
export class CreateRdsPostgresMetrics1dMV1724012000016 extends BaseClickHouseMigration {
  name = "CreateRdsPostgresMetrics1dMV1724012000016";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // -- 1-day target table
    this.log("Creating db_rds_postgresql_metrics_1d table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_postgresql_metrics_1d (
          timestamp       DateTime,
          organization_id String,
          instance_id     String,
          metric_name     LowCardinality(String),
          source          LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          sample_count    UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, source, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_rds_postgresql_metrics_1d
        TO ${database}.db_rds_postgresql_metrics_1d AS
        SELECT
          toStartOfDay(timestamp)     AS timestamp,
          organization_id,
          instance_id,
          metric_name,
          source,
          avg(metric_value)           AS avg_value,
          min(metric_value)           AS min_value,
          max(metric_value)           AS max_value,
          count()                     AS sample_count
        FROM ${database}.db_rds_postgresql_metrics
        GROUP BY timestamp, organization_id, instance_id, metric_name, source
      `,
    });

    this.log("db_rds_postgresql_metrics_1d table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping RDS PostgreSQL metrics _1d MV and target table...");

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_rds_postgresql_metrics_1d`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_rds_postgresql_metrics_1d`,
    });

    this.log("RDS PostgreSQL metrics _1d MV and target table dropped");
  }
}
