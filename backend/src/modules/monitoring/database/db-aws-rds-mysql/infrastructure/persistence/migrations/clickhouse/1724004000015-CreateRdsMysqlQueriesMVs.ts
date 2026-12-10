import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateRdsMysqlQueriesMVs1724004000015 extends BaseClickHouseMigration {
  name = "CreateRdsMysqlQueriesMVs1724004000015";
  moduleName = "monitoring-db-aws-rds-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // 1-hour query rollup
    this.log("Creating db_rds_mysql_queries_1h...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_mysql_queries_1h (
          timestamp            DateTime,
          organization_id      String,
          instance_id          LowCardinality(String),
          db_instance_identifier LowCardinality(String),
          query_digest         String,
          source               LowCardinality(String),
          exec_count           UInt64,
          total_latency_ms     Float64,
          avg_latency_ms       Float64,
          rows_examined        UInt64,
          rows_sent            UInt64,
          sample_count         UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, source, query_digest, timestamp)
        TTL timestamp + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_rds_mysql_queries_1h
        TO ${database}.db_rds_mysql_queries_1h AS
        SELECT
          toStartOfHour(timestamp) AS timestamp,
          organization_id, instance_id, db_instance_identifier, query_digest, source,
          sum(exec_count) AS exec_count,
          sum(total_latency_ms) AS total_latency_ms,
          avg(avg_latency_ms) AS avg_latency_ms,
          sum(rows_examined) AS rows_examined,
          sum(rows_sent) AS rows_sent,
          count() AS sample_count
        FROM ${database}.db_rds_mysql_queries
        GROUP BY timestamp, organization_id, instance_id, db_instance_identifier, query_digest, source
      `,
    });

    // 1-day query rollup
    this.log("Creating db_rds_mysql_queries_1d...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_mysql_queries_1d (
          timestamp            DateTime,
          organization_id      String,
          instance_id          LowCardinality(String),
          db_instance_identifier LowCardinality(String),
          query_digest         String,
          source               LowCardinality(String),
          exec_count           UInt64,
          total_latency_ms     Float64,
          avg_latency_ms       Float64,
          rows_examined        UInt64,
          rows_sent            UInt64,
          sample_count         UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, source, query_digest, db_instance_identifier, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_rds_mysql_queries_1d
        TO ${database}.db_rds_mysql_queries_1d AS
        SELECT
          toStartOfDay(timestamp) AS timestamp,
          organization_id, instance_id, db_instance_identifier, query_digest, source,
          sum(exec_count) AS exec_count,
          sum(total_latency_ms) AS total_latency_ms,
          avg(avg_latency_ms) AS avg_latency_ms,
          sum(rows_examined) AS rows_examined,
          sum(rows_sent) AS rows_sent,
          count() AS sample_count
        FROM ${database}.db_rds_mysql_queries
        GROUP BY timestamp, organization_id, instance_id, db_instance_identifier, query_digest, source
      `,
    });

    this.log("RDS MySQL queries MVs created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    for (const suffix of ["_1d", "_1h"]) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.mv_db_rds_mysql_queries${suffix}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_rds_mysql_queries${suffix}` });
    }
  }
}
