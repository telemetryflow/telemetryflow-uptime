import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB Aurora Monitoring — Queries Rollup Materialized Views
 *
 * Creates 2 rollup MVs from raw db_aurora_queries:
 *   - _1h: 1-hour aggregates (TTL 30d)
 *   - _1d: 1-day aggregates  (TTL 90d)
 *
 * Aggregates by sql_digest + wait_event with
 * sum(load_aas), sum(calls_per_second), avg(avg_latency_ms).
 * Uses AggregatingMergeTree engine.
 */
export class CreateAuroraQueriesMVs1724005000014 extends BaseClickHouseMigration {
  name = "CreateAuroraQueriesMVs1724005000014";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // ── 1-hour target table ─────────────────────────────────────────────
    this.log("Creating db_aurora_queries_1h table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_queries_1h (
          timestamp           DateTime,
          organization_id     String,
          cluster_identifier  String,
          instance_identifier LowCardinality(String),
          sql_digest          String,
          wait_event          LowCardinality(String),
          total_load_aas      Float64,
          total_calls_per_sec Float64,
          avg_latency_ms      Float64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, instance_identifier, sql_digest, wait_event, timestamp)
        TTL timestamp + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_aurora_queries_1h
        TO ${database}.db_aurora_queries_1h AS
        SELECT
          toStartOfHour(timestamp)     AS timestamp,
          organization_id,
          cluster_identifier,
          instance_identifier,
          sql_digest,
          wait_event,
          sum(load_aas)                AS total_load_aas,
          sum(calls_per_second)        AS total_calls_per_sec,
          avg(avg_latency_ms)          AS avg_latency_ms
        FROM ${database}.db_aurora_queries
        GROUP BY timestamp, organization_id, cluster_identifier, instance_identifier, sql_digest, wait_event
      `,
    });

    this.log("db_aurora_queries_1h table and MV created");

    // ── 1-day target table ──────────────────────────────────────────────
    this.log("Creating db_aurora_queries_1d table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_queries_1d (
          timestamp           DateTime,
          organization_id     String,
          cluster_identifier  String,
          instance_identifier LowCardinality(String),
          sql_digest          String,
          wait_event          LowCardinality(String),
          total_load_aas      Float64,
          total_calls_per_sec Float64,
          avg_latency_ms      Float64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, instance_identifier, sql_digest, wait_event, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_aurora_queries_1d
        TO ${database}.db_aurora_queries_1d AS
        SELECT
          toStartOfDay(timestamp)      AS timestamp,
          organization_id,
          cluster_identifier,
          instance_identifier,
          sql_digest,
          wait_event,
          sum(load_aas)                AS total_load_aas,
          sum(calls_per_second)        AS total_calls_per_sec,
          avg(avg_latency_ms)          AS avg_latency_ms
        FROM ${database}.db_aurora_queries
        GROUP BY timestamp, organization_id, cluster_identifier, instance_identifier, sql_digest, wait_event
      `,
    });

    this.log("db_aurora_queries_1d table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping Aurora queries MVs and target tables...");

    // Drop in reverse order: _1d → _1h (MV first, then table)
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_aurora_queries_1d`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_queries_1d`,
    });

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_aurora_queries_1h`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_queries_1h`,
    });

    this.log("Aurora queries MVs and target tables dropped");
  }
}
