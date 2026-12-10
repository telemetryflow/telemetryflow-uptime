import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB TimescaleDB Monitoring — Metrics 1-day Rollup MV
 *
 * Target table: db_timescaledb_metrics_1d (SummingMergeTree, TTL 365d)
 * MV: mv_db_timescaledb_metrics_1d
 */
export class CreateDbTimescaledbMetrics1dView1724009000013 extends BaseClickHouseMigration {
  name = "CreateDbTimescaledbMetrics1dView1724009000013";
  moduleName = "monitoring-db-timescaledb";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_timescaledb_metrics_1d target and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_timescaledb_metrics_1d (
          timestamp       DateTime,
          organization_id String,
          workspace_id    String,
          instance_id     String,
          host            String,
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_timescaledb_metrics_1d
        TO ${database}.db_timescaledb_metrics_1d AS
        SELECT
          toStartOfDay(timestamp)     AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          host,
          metric_name,
          avg(metric_value)           AS avg_value,
          min(metric_value)           AS min_value,
          max(metric_value)           AS max_value,
          count()                     AS count
        FROM ${database}.db_timescaledb_metrics
        GROUP BY timestamp, organization_id, workspace_id, instance_id, host, metric_name
      `,
    });

    this.log("db_timescaledb_metrics_1d target and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_timescaledb_metrics_1d target and MV...");
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.mv_db_timescaledb_metrics_1d` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_timescaledb_metrics_1d` });
    this.log("db_timescaledb_metrics_1d target and MV dropped");
  }
}
