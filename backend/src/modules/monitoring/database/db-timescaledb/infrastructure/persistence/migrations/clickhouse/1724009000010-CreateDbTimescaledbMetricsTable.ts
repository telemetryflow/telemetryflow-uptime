import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB TimescaleDB Monitoring — Metrics Table
 *
 * Stores raw time-series metrics scraped from monitored TimescaleDB instances
 * (query throughput, connection counts, hypertable sizes, compression stats, etc.).
 *
 * TTL: 7 days (raw data — rolled up into _1m / _1h / _1d aggregates).
 */
export class CreateDbTimescaledbMetrics1724009000010 extends BaseClickHouseMigration {
  name = "CreateDbTimescaledbMetrics1724009000010";
  moduleName = "monitoring-db-timescaledb";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_timescaledb_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_timescaledb_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          host              String,
          metric_name       LowCardinality(String),
          metric_value      Float64,
          metric_type       LowCardinality(String)  -- gauge, counter
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_tsdb_metrics_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_tsdb_metrics_instance_id", column: "instance_id", type: "bloom_filter" },
      { name: "idx_tsdb_metrics_metric_name", column: "metric_name", type: "set(64)" },
      { name: "idx_tsdb_metrics_org_id", column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_timescaledb_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_timescaledb_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_timescaledb_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_timescaledb_metrics`,
    });
    this.log("db_timescaledb_metrics table dropped");
  }
}
