import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — Queries Rollup Materialized View (1h)
 *
 * Creates the 1-hour rollup target table and MV from raw db_rds_postgresql_queries.
 * Uses AggregatingMergeTree engine.
 *
 * Aggregates by query_id + user + source with
 * sum(exec_count), sum(total_latency_ms), avg(avg_latency_ms),
 * sum(rows_processed), sum(deadlocks).
 *
 * TTL: 30 days
 */
export class CreateRdsPostgresQueries1hMV1724012000017 extends BaseClickHouseMigration {
  name = "CreateRdsPostgresQueries1hMV1724012000017";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // -- 1-hour target table
    this.log("Creating db_rds_postgresql_queries_1h table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_postgresql_queries_1h (
          timestamp          DateTime,
          organization_id    String,
          instance_id        String,
          query_id           String,
          user               LowCardinality(String),
          source             LowCardinality(String),
          total_exec_count   UInt64,
          total_latency_ms   Float64,
          avg_latency_ms     Float64,
          total_rows         UInt64,
          total_deadlocks    UInt64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, query_id, user, source, timestamp)
        TTL timestamp + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_rds_postgresql_queries_1h
        TO ${database}.db_rds_postgresql_queries_1h AS
        SELECT
          toStartOfHour(timestamp)    AS timestamp,
          organization_id,
          instance_id,
          query_id,
          user,
          source,
          sum(exec_count)             AS total_exec_count,
          sum(total_latency_ms)       AS total_latency_ms,
          avg(avg_latency_ms)         AS avg_latency_ms,
          sum(rows_processed)         AS total_rows,
          sum(deadlocks)              AS total_deadlocks
        FROM ${database}.db_rds_postgresql_queries
        GROUP BY timestamp, organization_id, instance_id, query_id, user, source
      `,
    });

    this.log("db_rds_postgresql_queries_1h table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping RDS PostgreSQL queries _1h MV and target table...");

    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_db_rds_postgresql_queries_1h`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_rds_postgresql_queries_1h`,
    });

    this.log("RDS PostgreSQL queries _1h MV and target table dropped");
  }
}
