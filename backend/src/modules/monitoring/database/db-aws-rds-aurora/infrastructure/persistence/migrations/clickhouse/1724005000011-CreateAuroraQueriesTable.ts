import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB Aurora Monitoring — Queries Table
 *
 * Stores per-query performance insights from AWS RDS Aurora clusters
 * (SQL digest, wait events, load, latency, rows examined/sent, etc.).
 *
 * TTL: 30 days (detailed query data — rolled up into _1h / _1d aggregates).
 */
export class CreateAuroraQueriesTable1724005000011 extends BaseClickHouseMigration {
  name = "CreateAuroraQueriesTable1724005000011";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_aurora_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_queries (
          organization_id     String,
          workspace_id        String,
          cluster_identifier  String,
          instance_identifier LowCardinality(String),
          sql_digest          String,
          sql_text            String,
          sql_tokenized       String,
          wait_event          LowCardinality(String),
          wait_event_type     LowCardinality(String),
          load_aas            Float64,
          calls_per_second    Float64,
          avg_latency_ms      Float64,
          rows_examined       UInt64,
          rows_sent           UInt64,
          db_user             LowCardinality(String),
          client_host         String,
          timestamp           DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, instance_identifier, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_aurora_queries_timestamp",          column: "timestamp",           type: "minmax" },
      { name: "idx_aurora_queries_cluster_identifier", column: "cluster_identifier",  type: "bloom_filter" },
      { name: "idx_aurora_queries_instance_identifier", column: "instance_identifier", type: "bloom_filter" },
      { name: "idx_aurora_queries_sql_digest",         column: "sql_digest",          type: "bloom_filter" },
      { name: "idx_aurora_queries_wait_event",         column: "wait_event",          type: "set(64)" },
      { name: "idx_aurora_queries_db_user",            column: "db_user",             type: "set(32)" },
      { name: "idx_aurora_queries_org_id",             column: "organization_id",     type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_aurora_queries ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_aurora_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_aurora_queries table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_queries`,
    });
    this.log("db_aurora_queries table dropped");
  }
}
