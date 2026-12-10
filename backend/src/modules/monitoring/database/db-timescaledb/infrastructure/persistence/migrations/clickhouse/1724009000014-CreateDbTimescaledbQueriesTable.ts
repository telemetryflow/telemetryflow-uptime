import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB TimescaleDB Monitoring — Queries Table
 *
 * Stores individual query snapshots scraped from TimescaleDB instances
 * (query text fingerprint, duration, resource usage, etc.).
 *
 * TTL: 30 days.
 */
export class CreateDbTimescaledbQueries1724009000014 extends BaseClickHouseMigration {
  name = "CreateDbTimescaledbQueries1724009000014";
  moduleName = "monitoring-db-timescaledb";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_timescaledb_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_timescaledb_queries (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          host              String,
          query_fingerprint String,
          query_kind        LowCardinality(String),
          duration_ms       Float64,
          rows_read         UInt64,
          rows_written      UInt64,
          memory_bytes      UInt64,
          shared_blks_hit   UInt64,
          shared_blks_read  UInt64,
          database_name     String,
          user_name         String,
          application_name  String
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("db_timescaledb_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_timescaledb_queries table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_timescaledb_queries`,
    });
    this.log("db_timescaledb_queries table dropped");
  }
}
