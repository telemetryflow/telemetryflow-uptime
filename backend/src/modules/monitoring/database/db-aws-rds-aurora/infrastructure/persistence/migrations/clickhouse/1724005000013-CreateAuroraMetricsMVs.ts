import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB Aurora Monitoring — Metrics Rollup Materialized Views
 *
 * Creates 3 rollup MVs from raw db_aurora_metrics:
 *   - _1m: 1-minute aggregates (TTL 7d)
 *   - _1h: 1-hour aggregates   (TTL 30d)
 *   - _1d: 1-day aggregates    (TTL 90d)
 *
 * All target tables use SummingMergeTree engine with
 * avg_value, min_value, max_value, sample_count columns.
 */
export class CreateAuroraMetricsMVs1724005000013 extends BaseClickHouseMigration {
  name = "CreateAuroraMetricsMVs1724005000013";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // ── 1-minute target table ───────────────────────────────────────────
    this.log("Creating db_aurora_metrics_1m table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_metrics_1m (
          timestamp           DateTime,
          organization_id     String,
          cluster_identifier  String,
          instance_identifier LowCardinality(String),
          metric_name         LowCardinality(String),
          metric_category     LowCardinality(String),
          avg_value           Float64,
          min_value           Float64,
          max_value           Float64,
          sample_count        UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, instance_identifier, metric_name, metric_category, timestamp)
        TTL timestamp + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_aurora_metrics_1m
        TO ${database}.db_aurora_metrics_1m AS
        SELECT
          toStartOfMinute(timestamp)   AS timestamp,
          organization_id,
          cluster_identifier,
          instance_identifier,
          metric_name,
          metric_category,
          avg(value)                   AS avg_value,
          min(value)                   AS min_value,
          max(value)                   AS max_value,
          count()                      AS sample_count
        FROM ${database}.db_aurora_metrics
        GROUP BY timestamp, organization_id, cluster_identifier, instance_identifier, metric_name, metric_category
      `,
    });

    this.log("db_aurora_metrics_1m table and MV created");

    // ── 1-hour target table ─────────────────────────────────────────────
    this.log("Creating db_aurora_metrics_1h table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_metrics_1h (
          timestamp           DateTime,
          organization_id     String,
          cluster_identifier  String,
          instance_identifier LowCardinality(String),
          metric_name         LowCardinality(String),
          metric_category     LowCardinality(String),
          avg_value           Float64,
          min_value           Float64,
          max_value           Float64,
          sample_count        UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, instance_identifier, metric_name, metric_category, timestamp)
        TTL timestamp + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_aurora_metrics_1h
        TO ${database}.db_aurora_metrics_1h AS
        SELECT
          toStartOfHour(timestamp)     AS timestamp,
          organization_id,
          cluster_identifier,
          instance_identifier,
          metric_name,
          metric_category,
          avg(value)                   AS avg_value,
          min(value)                   AS min_value,
          max(value)                   AS max_value,
          count()                      AS sample_count
        FROM ${database}.db_aurora_metrics
        GROUP BY timestamp, organization_id, cluster_identifier, instance_identifier, metric_name, metric_category
      `,
    });

    this.log("db_aurora_metrics_1h table and MV created");

    // ── 1-day target table ──────────────────────────────────────────────
    this.log("Creating db_aurora_metrics_1d table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_metrics_1d (
          timestamp           DateTime,
          organization_id     String,
          cluster_identifier  String,
          instance_identifier LowCardinality(String),
          metric_name         LowCardinality(String),
          metric_category     LowCardinality(String),
          avg_value           Float64,
          min_value           Float64,
          max_value           Float64,
          sample_count        UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, instance_identifier, metric_name, metric_category, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_aurora_metrics_1d
        TO ${database}.db_aurora_metrics_1d AS
        SELECT
          toStartOfDay(timestamp)      AS timestamp,
          organization_id,
          cluster_identifier,
          instance_identifier,
          metric_name,
          metric_category,
          avg(value)                   AS avg_value,
          min(value)                   AS min_value,
          max(value)                   AS max_value,
          count()                      AS sample_count
        FROM ${database}.db_aurora_metrics
        GROUP BY timestamp, organization_id, cluster_identifier, instance_identifier, metric_name, metric_category
      `,
    });

    this.log("db_aurora_metrics_1d table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping Aurora metrics MVs and target tables...");

    // Drop in reverse order: _1d → _1h → _1m (MV first, then table)
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_aurora_metrics_1d`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_metrics_1d`,
    });

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_aurora_metrics_1h`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_metrics_1h`,
    });

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_aurora_metrics_1m`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_metrics_1m`,
    });

    this.log("Aurora metrics MVs and target tables dropped");
  }
}
