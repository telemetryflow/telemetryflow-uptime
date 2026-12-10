import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMssqlMetricsMv1724011000011 extends BaseClickHouseMigration {
  name = "CreateDbMssqlMetricsMv1724011000011";
  moduleName = "monitoring-db-mssql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mssql_metrics rollup tables and MVs...");

    // 1-minute target table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_metrics_1m (
          timestamp       DateTime,
          instance_id     UUID,
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64,
          organization_id String,
          workspace_id    String,
          tenant_id       String
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (instance_id, metric_name, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mssql_metrics_1m
        TO ${database}.db_mssql_metrics_1m AS
        SELECT
          toStartOfMinute(timestamp) AS timestamp,
          instance_id,
          metric_name,
          avg(value)   AS avg_value,
          min(value)   AS min_value,
          max(value)   AS max_value,
          count()      AS count,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_mssql_metrics
        GROUP BY timestamp, instance_id, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // 1-hour target table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_metrics_1h (
          timestamp       DateTime,
          instance_id     UUID,
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64,
          organization_id String,
          workspace_id    String,
          tenant_id       String
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (instance_id, metric_name, organization_id, workspace_id, tenant_id, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mssql_metrics_1h
        TO ${database}.db_mssql_metrics_1h AS
        SELECT
          toStartOfHour(timestamp) AS timestamp,
          instance_id,
          metric_name,
          avg(value)   AS avg_value,
          min(value)   AS min_value,
          max(value)   AS max_value,
          count()      AS count,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_mssql_metrics
        GROUP BY timestamp, instance_id, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // 1-day target table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_metrics_1d (
          timestamp       DateTime,
          instance_id     UUID,
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64,
          organization_id String,
          workspace_id    String,
          tenant_id       String
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (instance_id, metric_name, timestamp)
        TTL timestamp + INTERVAL 730 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mssql_metrics_1d
        TO ${database}.db_mssql_metrics_1d AS
        SELECT
          toStartOfDay(timestamp) AS timestamp,
          instance_id,
          metric_name,
          avg(value)   AS avg_value,
          min(value)   AS min_value,
          max(value)   AS max_value,
          count()      AS count,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_mssql_metrics
        GROUP BY timestamp, instance_id, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("db_mssql_metrics rollup tables and MVs created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mssql_metrics rollup tables and MVs...");
    for (const view of ["mv_db_mssql_metrics_1d", "mv_db_mssql_metrics_1h", "mv_db_mssql_metrics_1m"]) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.${view}` });
    }
    for (const table of ["db_mssql_metrics_1d", "db_mssql_metrics_1h", "db_mssql_metrics_1m"]) {
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.${table}` });
    }
    this.log("db_mssql_metrics rollup tables and MVs dropped");
  }
}
