import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB ClickHouse Monitoring — Queries Hourly Rollup MV
 *
 * Aggregates raw query records from db_clickhouse_queries into
 * db_clickhouse_queries_1h (per fingerprint per hour).
 *
 * TTL: 90 days
 */
export class CreateDbClickhouseQueriesMv1724007000013 extends BaseClickHouseMigration {
  name = "CreateDbClickhouseQueriesMv1724007000013";
  moduleName = "monitoring-db-clickhouse";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_clickhouse_queries_1h table and MV...");

    // -------------------------------------------------------------------------
    // Hourly aggregated queries target table
    // -------------------------------------------------------------------------
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_clickhouse_queries_1h (
          timestamp           DateTime,
          organization_id     String,
          workspace_id        String,
          instance_id         String,
          query_fingerprint   String,
          query_kind          LowCardinality(String),
          total_count         UInt64,
          error_count         UInt64,
          sum_duration_ms     Float64,
          min_duration_ms     Float64,
          max_duration_ms     Float64,
          sum_read_rows       UInt64,
          sum_read_bytes      UInt64,
          sum_memory_usage    UInt64,
          max_memory_usage    UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, toStartOfHour(timestamp), query_fingerprint, query_kind)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // -------------------------------------------------------------------------
    // MV: raw → hourly aggregate
    // -------------------------------------------------------------------------
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_clickhouse_queries_1h
        TO ${database}.db_clickhouse_queries_1h AS
        SELECT
          toStartOfHour(timestamp)            AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          query_fingerprint,
          query_kind,
          count()                             AS total_count,
          countIf(exception_code != 0)        AS error_count,
          sum(query_duration_ms)              AS sum_duration_ms,
          min(query_duration_ms)              AS min_duration_ms,
          max(query_duration_ms)              AS max_duration_ms,
          sum(read_rows)                      AS sum_read_rows,
          sum(read_bytes)                     AS sum_read_bytes,
          sum(memory_usage)                   AS sum_memory_usage,
          max(peak_memory_usage)              AS max_memory_usage
        FROM ${database}.db_clickhouse_queries
        GROUP BY timestamp, organization_id, workspace_id, instance_id, query_fingerprint, query_kind
      `,
    });

    this.log("db_clickhouse_queries_1h table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_clickhouse_queries_1h table and MV...");

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_clickhouse_queries_1h`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_clickhouse_queries_1h`,
    });

    this.log("db_clickhouse_queries_1h table and MV dropped");
  }
}
