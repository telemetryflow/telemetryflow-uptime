import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbCockroachdbQueriesMv17240080000013 extends BaseClickHouseMigration {
  name = "CreateDbCockroachdbQueriesMv17240080000013";
  moduleName = "monitoring-db-cockroachdb";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_cockroachdb_queries_1h rollup table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_cockroachdb_queries_1h (
          timestamp               DateTime,
          organization_id         String,
          workspace_id            String,
          instance_id             String,
          fingerprint_id          String,
          query_fingerprint       String,
          app_name                LowCardinality(String),
          execution_count_sum     UInt64,
          execution_count_avg     Float64,
          rows_read_avg           AggregateFunction(avg, Float64),
          rows_written_avg        AggregateFunction(avg, Float64),
          latency_mean_ms_avg     AggregateFunction(avg, Float64),
          latency_p50_ms_avg      AggregateFunction(avg, Float64),
          latency_p90_ms_avg      AggregateFunction(avg, Float64),
          latency_p99_ms_avg      AggregateFunction(avg, Float64),
          max_mem_usage_avg       AggregateFunction(avg, Float64),
          contention_time_avg_ms  AggregateFunction(avg, Float64),
          cpu_nanos_avg           AggregateFunction(avg, Float64),
          query_type              LowCardinality(String)
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        -- app_name/query_type/workspace_id are GROUP BY dims and must be in the
        -- sort key, else AggregatingMergeTree collapses distinct app/query-type
        -- rows to arbitrary values. query_fingerprint is an any() pick (1:1 with
        -- fingerprint_id) so it stays outside the key under the setting below.
        ORDER BY (organization_id, instance_id, fingerprint_id, app_name, query_type, workspace_id, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192, allow_dimensions_outside_sorting_key = 1
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_cockroachdb_queries_1h
        TO ${database}.db_cockroachdb_queries_1h AS
        SELECT
          toStartOfHour(timestamp)   AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          fingerprint_id,
          any(query_fingerprint)     AS query_fingerprint,
          app_name,
          sum(execution_count)       AS execution_count_sum,
          avg(execution_count)       AS execution_count_avg,
          avgState(rows_read_avg)    AS rows_read_avg,
          avgState(rows_written_avg) AS rows_written_avg,
          avgState(latency_mean_ms)  AS latency_mean_ms_avg,
          avgState(latency_p50_ms)   AS latency_p50_ms_avg,
          avgState(latency_p90_ms)   AS latency_p90_ms_avg,
          avgState(latency_p99_ms)   AS latency_p99_ms_avg,
          avgState(max_mem_usage_avg)      AS max_mem_usage_avg,
          avgState(contention_time_avg_ms) AS contention_time_avg_ms,
          avgState(cpu_nanos_avg)          AS cpu_nanos_avg,
          query_type
        FROM ${database}.db_cockroachdb_queries
        GROUP BY timestamp, organization_id, workspace_id, instance_id, fingerprint_id, app_name, query_type
      `,
    });

    this.log("db_cockroachdb_queries_1h rollup table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_cockroachdb_queries_1h rollup table and MV...");

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_cockroachdb_queries_1h`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_cockroachdb_queries_1h`,
    });

    this.log("db_cockroachdb_queries_1h rollup table and MV dropped");
  }
}
