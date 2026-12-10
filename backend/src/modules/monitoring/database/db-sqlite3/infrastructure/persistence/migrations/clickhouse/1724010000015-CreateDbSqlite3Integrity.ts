import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB SQLite3 Monitoring — Integrity Checks Table
 *
 * Stores results of PRAGMA integrity_check, PRAGMA foreign_key_check, etc.
 * for tracked SQLite3 database files.
 *
 * TTL: 90 days
 */
export class CreateDbSqlite3Integrity1724010000015 extends BaseClickHouseMigration {
  name = "CreateDbSqlite3Integrity1724010000015";
  moduleName = "monitoring-db-sqlite3";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_sqlite3_integrity table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_sqlite3_integrity (
          timestamp           DateTime64(3),
          organization_id     String,
          workspace_id        String,
          instance_id         String,
          check_type          LowCardinality(String),
          status              LowCardinality(String),
          message             String,
          error_count         UInt32,
          details             Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, check_type, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes
    const indexes = [
      { name: "idx_dbsqlite_integrity_timestamp",   column: "timestamp",       type: "minmax" },
      { name: "idx_dbsqlite_integrity_instance_id", column: "instance_id",     type: "bloom_filter" },
      { name: "idx_dbsqlite_integrity_check_type",  column: "check_type",      type: "set(16)" },
      { name: "idx_dbsqlite_integrity_status",      column: "status",          type: "set(8)" },
      { name: "idx_dbsqlite_integrity_org_id",      column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_sqlite3_integrity ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_sqlite3_integrity table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_sqlite3_integrity table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_sqlite3_integrity`,
    });
    this.log("db_sqlite3_integrity table dropped");
  }
}
