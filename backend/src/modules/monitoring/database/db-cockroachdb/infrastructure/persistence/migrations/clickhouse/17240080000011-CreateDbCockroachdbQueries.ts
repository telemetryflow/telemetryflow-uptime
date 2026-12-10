import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbCockroachdbQueries17240080000011 extends BaseClickHouseMigration {
  name = "CreateDbCockroachdbQueries17240080000011";
  moduleName = "monitoring-db-cockroachdb";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_cockroachdb_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_cockroachdb_queries (
          timestamp           DateTime64(3),
          organization_id     String,
          workspace_id        String,
          instance_id         String,
          node_id             String,
          fingerprint_id      String,
          query_fingerprint   String,
          app_name            LowCardinality(String),
          execution_count     UInt64,
          rows_read_avg       Float64,
          rows_written_avg    Float64,
          bytes_read_avg      Float64,
          latency_mean_ms     Float64,
          latency_p50_ms      Float64,
          latency_p90_ms      Float64,
          latency_p99_ms      Float64,
          max_mem_usage_avg   Float64,
          network_bytes_avg   Float64,
          contention_time_avg_ms Float64,
          cpu_nanos_avg       Float64,
          query_type          LowCardinality(String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, fingerprint_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_crdb_queries_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_crdb_queries_instance_id", column: "instance_id", type: "bloom_filter" },
      { name: "idx_crdb_queries_app_name", column: "app_name", type: "set(32)" },
      { name: "idx_crdb_queries_query_type", column: "query_type", type: "set(16)" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_cockroachdb_queries ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_cockroachdb_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_cockroachdb_queries table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_cockroachdb_queries`,
    });
    this.log("db_cockroachdb_queries table dropped");
  }
}
