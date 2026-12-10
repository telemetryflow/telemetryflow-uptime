import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB TimescaleDB Monitoring — Metrics 1-minute Rollup MV
 *
 * Target table: db_timescaledb_metrics_1m (SummingMergeTree, TTL 30d)
 * MV: mv_db_timescaledb_metrics_1m
 */
export class CreateDbTimescaledbMetrics1mView1724009000011 extends BaseClickHouseMigration {
  name = "CreateDbTimescaledbMetrics1mView1724009000011";
  moduleName = "monitoring-db-timescaledb";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_timescaledb_metrics_1m target and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_timescaledb_metrics_1m (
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
        TTL timestamp + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_timescaledb_metrics_1m
        TO ${database}.db_timescaledb_metrics_1m AS
        SELECT
          toStartOfMinute(timestamp)  AS timestamp,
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

    this.log("db_timescaledb_metrics_1m target and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_timescaledb_metrics_1m target and MV...");
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.mv_db_timescaledb_metrics_1m` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_timescaledb_metrics_1m` });
    this.log("db_timescaledb_metrics_1m target and MV dropped");
  }
}
