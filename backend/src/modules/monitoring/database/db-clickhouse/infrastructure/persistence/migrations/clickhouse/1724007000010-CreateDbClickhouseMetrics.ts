import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";
import { ROLLUP_TTL_DAYS } from "@/modules/monitoring/database/shared/clickhouseRetention";

/**
 * DB ClickHouse Monitoring — Metrics Table
 *
 * Stores raw time-series metrics scraped from monitored ClickHouse instances
 * (query throughput, memory usage, insert rates, merge counts, etc.).
 *
 * TTL: 7 days (raw data — rolled up into _1m / _1h / _1d aggregates).
 */
export class CreateDbClickhouseMetrics1724007000010 extends BaseClickHouseMigration {
  name = "CreateDbClickhouseMetrics1724007000010";
  moduleName = "monitoring-db-clickhouse";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_clickhouse_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_clickhouse_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          cluster_name      String,
          shard_num         UInt16,
          replica_name      String,
          host              String,
          metric_name       LowCardinality(String),
          metric_value      Float64,
          metric_type       LowCardinality(String)  -- gauge, counter
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL ${ROLLUP_TTL_DAYS} DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_dbch_metrics_timestamp",     column: "timestamp",    type: "minmax" },
      { name: "idx_dbch_metrics_instance_id",   column: "instance_id",  type: "bloom_filter" },
      { name: "idx_dbch_metrics_metric_name",   column: "metric_name",  type: "set(64)" },
      { name: "idx_dbch_metrics_org_id",        column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_clickhouse_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_clickhouse_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_clickhouse_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_clickhouse_metrics`,
    });
    this.log("db_clickhouse_metrics table dropped");
  }
}
