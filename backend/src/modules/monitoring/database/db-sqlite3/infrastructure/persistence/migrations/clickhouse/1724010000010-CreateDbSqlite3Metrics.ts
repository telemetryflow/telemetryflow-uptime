import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB SQLite3 Monitoring — Metrics Table
 *
 * Stores raw time-series metrics scraped from monitored SQLite3 database files
 * (file size, cache hit ratio, page count, WAL frames, busy handler invocations, etc.).
 *
 * TTL: 7 days (raw data — rolled up into _1m / _1h / _1d aggregates).
 */
export class CreateDbSqlite3Metrics1724010000010 extends BaseClickHouseMigration {
  name = "CreateDbSqlite3Metrics1724010000010";
  moduleName = "monitoring-db-sqlite3";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_sqlite3_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_sqlite3_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          metric_name       LowCardinality(String),
          metric_value      Float64,
          labels            Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_dbsqlite_metrics_timestamp",   column: "timestamp",       type: "minmax" },
      { name: "idx_dbsqlite_metrics_instance_id", column: "instance_id",     type: "bloom_filter" },
      { name: "idx_dbsqlite_metrics_metric_name", column: "metric_name",     type: "set(64)" },
      { name: "idx_dbsqlite_metrics_org_id",      column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_sqlite3_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_sqlite3_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_sqlite3_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_sqlite3_metrics`,
    });
    this.log("db_sqlite3_metrics table dropped");
  }
}
