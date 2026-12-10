import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — Queries Table
 *
 * Stores per-query performance data from RDS PostgreSQL instances
 * (pg_stat_statements, PostgreSQL logs, Performance Insights).
 *
 * TTL: 30 days (detailed query data — rolled up into _1h / _1d aggregates).
 */
export class CreateRdsPostgresQueriesTable1724012000011 extends BaseClickHouseMigration {
  name = "CreateRdsPostgresQueriesTable1724012000011";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_postgresql_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_postgresql_queries (
          timestamp          DateTime64(3),
          organization_id    String,
          instance_id        String,
          query_id           String,
          query_text         String,
          database_name      String,
          user               LowCardinality(String),
          source             LowCardinality(String),
          exec_count         UInt64,
          total_latency_ms   Float64,
          avg_latency_ms     Float64,
          rows_processed     UInt64,
          shared_blks_hit    UInt64,
          shared_blks_read   UInt64,
          temp_blks_read     UInt64,
          temp_blks_written  UInt64,
          blk_read_time_ms   Float64,
          blk_write_time_ms  Float64,
          wal_records        UInt64,
          wal_bytes          UInt64,
          deadlocks          UInt64
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, query_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_rds_pg_queries_timestamp",      column: "timestamp",       type: "minmax" },
      { name: "idx_rds_pg_queries_instance_id",     column: "instance_id",     type: "bloom_filter" },
      { name: "idx_rds_pg_queries_query_id",        column: "query_id",        type: "bloom_filter" },
      { name: "idx_rds_pg_queries_database_name",   column: "database_name",   type: "set(32)" },
      { name: "idx_rds_pg_queries_user",            column: "user",            type: "set(32)" },
      { name: "idx_rds_pg_queries_source",          column: "source",          type: "set(16)" },
      { name: "idx_rds_pg_queries_org_id",          column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_rds_postgresql_queries ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_rds_postgresql_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_rds_postgresql_queries table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_rds_postgresql_queries`,
    });
    this.log("db_rds_postgresql_queries table dropped");
  }
}
