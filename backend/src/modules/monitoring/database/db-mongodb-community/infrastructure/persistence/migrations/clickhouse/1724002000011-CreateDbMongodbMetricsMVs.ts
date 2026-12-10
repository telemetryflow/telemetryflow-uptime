import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB MongoDB Community Monitoring -- Metrics Rollup Materialized Views
 *
 * Creates three pre-aggregated target tables and the MVs that populate them:
 *   - db_mongodb_metrics_1m  -> 1-minute rollup, TTL 90 days (SummingMergeTree)
 *   - db_mongodb_metrics_1h  -> 1-hour   rollup, TTL 180 days (AggregatingMergeTree)
 *   - db_mongodb_metrics_1d  -> 1-day    rollup, TTL 365 days (AggregatingMergeTree)
 */
export class CreateDbMongodbMetricsMv1724002000011 extends BaseClickHouseMigration {
  name = "CreateDbMongodbMetricsMv1724002000011";
  moduleName = "monitoring-db-mongodb-community";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mongodb_metrics rollup tables and MVs...");

    // -------------------------------------------------------------------------
    // 1-minute target table
    // -------------------------------------------------------------------------
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_metrics_1m (
          timestamp       DateTime,
          organization_id String,
          workspace_id    String,
          instance_id     String,
          replica_set     String,
          member_state    LowCardinality(String),
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // 1-minute MV
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_metrics_1m
        TO ${database}.db_mongodb_metrics_1m AS
        SELECT
          toStartOfMinute(timestamp)  AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          replica_set,
          member_state,
          metric_name,
          avg(metric_value)           AS avg_value,
          min(metric_value)           AS min_value,
          max(metric_value)           AS max_value,
          count()                     AS count
        FROM ${database}.db_mongodb_metrics
        GROUP BY timestamp, organization_id, workspace_id, instance_id, replica_set, member_state, metric_name
      `,
    });

    // -------------------------------------------------------------------------
    // 1-hour target table
    // -------------------------------------------------------------------------
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_metrics_1h (
          timestamp       DateTime,
          organization_id String,
          workspace_id    String,
          instance_id     String,
          replica_set     String,
          member_state    LowCardinality(String),
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, workspace_id, replica_set, member_state, timestamp)
        TTL timestamp + INTERVAL 180 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // 1-hour MV
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_metrics_1h
        TO ${database}.db_mongodb_metrics_1h AS
        SELECT
          toStartOfHour(timestamp)    AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          replica_set,
          member_state,
          metric_name,
          avg(metric_value)           AS avg_value,
          min(metric_value)           AS min_value,
          max(metric_value)           AS max_value,
          count()                     AS count
        FROM ${database}.db_mongodb_metrics
        GROUP BY timestamp, organization_id, workspace_id, instance_id, replica_set, member_state, metric_name
      `,
    });

    // -------------------------------------------------------------------------
    // 1-day target table
    // -------------------------------------------------------------------------
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_metrics_1d (
          timestamp       DateTime,
          organization_id String,
          workspace_id    String,
          instance_id     String,
          replica_set     String,
          member_state    LowCardinality(String),
          metric_name     LowCardinality(String),
          avg_value       Float64,
          min_value       Float64,
          max_value       Float64,
          count           UInt64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // 1-day MV
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_metrics_1d
        TO ${database}.db_mongodb_metrics_1d AS
        SELECT
          toStartOfDay(timestamp)     AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          replica_set,
          member_state,
          metric_name,
          avg(metric_value)           AS avg_value,
          min(metric_value)           AS min_value,
          max(metric_value)           AS max_value,
          count()                     AS count
        FROM ${database}.db_mongodb_metrics
        GROUP BY timestamp, organization_id, workspace_id, instance_id, replica_set, member_state, metric_name
      `,
    });

    this.log("db_mongodb_metrics rollup tables and MVs created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mongodb_metrics rollup tables and MVs...");

    for (const view of [
      "mv_db_mongodb_metrics_1d",
      "mv_db_mongodb_metrics_1h",
      "mv_db_mongodb_metrics_1m",
    ]) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.${view}` });
    }

    for (const table of [
      "db_mongodb_metrics_1d",
      "db_mongodb_metrics_1h",
      "db_mongodb_metrics_1m",
    ]) {
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.${table}` });
    }

    this.log("db_mongodb_metrics rollup tables and MVs dropped");
  }
}
