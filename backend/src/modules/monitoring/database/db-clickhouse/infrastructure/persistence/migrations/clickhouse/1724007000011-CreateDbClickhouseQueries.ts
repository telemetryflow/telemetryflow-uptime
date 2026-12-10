import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB ClickHouse Monitoring — Queries Table
 *
 * Stores individual query execution records harvested from the monitored
 * ClickHouse instance's system.query_log table.
 *
 * TTL: 7 days (raw query log — rolled up into _1h aggregate).
 */
export class CreateDbClickhouseQueries1724007000011 extends BaseClickHouseMigration {
  name = "CreateDbClickhouseQueries1724007000011";
  moduleName = "monitoring-db-clickhouse";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_clickhouse_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_clickhouse_queries (
          timestamp             DateTime64(3),
          organization_id       String,
          workspace_id          String,
          instance_id           String,
          query_id              String,
          query_fingerprint     String,
          query_kind            LowCardinality(String),
          query_duration_ms     Float64,
          read_rows             UInt64,
          read_bytes            UInt64,
          written_rows          UInt64,
          written_bytes         UInt64,
          result_rows           UInt64,
          result_bytes          UInt64,
          memory_usage          UInt64,
          peak_memory_usage     UInt64,
          thread_count          UInt16,
          user                  LowCardinality(String),
          client_hostname       String,
          databases             Array(String),
          tables                Array(String),
          is_initial_query      UInt8,
          exception             String,
          exception_code        Int32,
          normalized_query      String
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, query_fingerprint, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes
    const indexes = [
      { name: "idx_dbch_queries_timestamp",       column: "timestamp",        type: "minmax" },
      { name: "idx_dbch_queries_instance_id",     column: "instance_id",      type: "bloom_filter" },
      { name: "idx_dbch_queries_fingerprint",     column: "query_fingerprint", type: "bloom_filter" },
      { name: "idx_dbch_queries_query_id",        column: "query_id",         type: "bloom_filter" },
      { name: "idx_dbch_queries_org_id",          column: "organization_id",  type: "bloom_filter" },
      { name: "idx_dbch_queries_user",            column: "user",             type: "set(32)" },
      { name: "idx_dbch_queries_exception_code",  column: "exception_code",   type: "set(0)" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_clickhouse_queries ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_clickhouse_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_clickhouse_queries table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_clickhouse_queries`,
    });
    this.log("db_clickhouse_queries table dropped");
  }
}
