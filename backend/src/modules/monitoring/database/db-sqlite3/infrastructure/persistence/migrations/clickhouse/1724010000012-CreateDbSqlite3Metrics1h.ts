import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB SQLite3 Monitoring — 1-Hour Rollup Materialized View
 *
 * Creates the _1h target table and MV from raw db_sqlite3_metrics.
 * TTL: 90 days
 */
export class CreateDbSqlite3Metrics1h1724010000012 extends BaseClickHouseMigration {
  name = "CreateDbSqlite3Metrics1h1724010000012";
  moduleName = "monitoring-db-sqlite3";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_sqlite3_metrics_1h table and MV...");

    // 1-hour target table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_sqlite3_metrics_1h (
          timestamp       DateTime,
          organization_id String,
          workspace_id    String,
          instance_id     String,
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // 1-hour MV
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_sqlite3_metrics_1h
        TO ${database}.db_sqlite3_metrics_1h AS
        SELECT
          toStartOfHour(timestamp)    AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          metric_name,
          avg(metric_value)           AS avg_value,
          min(metric_value)           AS min_value,
          max(metric_value)           AS max_value,
          count()                     AS count
        FROM ${database}.db_sqlite3_metrics
        GROUP BY timestamp, organization_id, workspace_id, instance_id, metric_name
      `,
    });

    this.log("db_sqlite3_metrics_1h table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_sqlite3_metrics_1h table and MV...");

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_sqlite3_metrics_1h`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_sqlite3_metrics_1h`,
    });

    this.log("db_sqlite3_metrics_1h table and MV dropped");
  }
}
