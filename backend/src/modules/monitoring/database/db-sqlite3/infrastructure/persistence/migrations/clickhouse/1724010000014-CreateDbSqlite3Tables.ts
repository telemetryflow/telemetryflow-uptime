import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB SQLite3 Monitoring — Table Stats Table
 *
 * Stores per-table statistics scraped from SQLite3 databases
 * (row counts, page usage, index counts, etc.).
 *
 * Uses ReplacingMergeTree to keep the latest snapshot per table per instance.
 * TTL: 30 days
 */
export class CreateDbSqlite3Tables1724010000014 extends BaseClickHouseMigration {
  name = "CreateDbSqlite3Tables1724010000014";
  moduleName = "monitoring-db-sqlite3";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_sqlite3_tables table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_sqlite3_tables (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          database_name     LowCardinality(String),
          table_name        String,
          table_type        LowCardinality(String),
          row_count         UInt64,
          page_count        UInt64,
          size_bytes        UInt64,
          index_count       UInt32,
          column_count      UInt32,
          without_rowid     UInt8,
          strict_mode       UInt8
        )
        ENGINE = ReplacingMergeTree(timestamp)
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, database_name, table_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes
    const indexes = [
      { name: "idx_dbsqlite_tables_timestamp",    column: "timestamp",       type: "minmax" },
      { name: "idx_dbsqlite_tables_instance_id",  column: "instance_id",     type: "bloom_filter" },
      { name: "idx_dbsqlite_tables_db_name",      column: "database_name",   type: "set(32)" },
      { name: "idx_dbsqlite_tables_org_id",       column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_sqlite3_tables ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_sqlite3_tables table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_sqlite3_tables table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_sqlite3_tables`,
    });
    this.log("db_sqlite3_tables table dropped");
  }
}
