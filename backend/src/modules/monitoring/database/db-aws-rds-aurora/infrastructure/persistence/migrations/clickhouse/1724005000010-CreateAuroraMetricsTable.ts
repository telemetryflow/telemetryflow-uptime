import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB Aurora Monitoring — Metrics Table
 *
 * Stores raw time-series metrics scraped from AWS RDS Aurora clusters
 * (CPU, memory, connections, IOPS, replication lag, buffer pool, etc.).
 *
 * TTL: 90 days (raw data — rolled up into _1m / _1h / _1d aggregates).
 */
export class CreateAuroraMetricsTable1724005000010 extends BaseClickHouseMigration {
  name = "CreateAuroraMetricsTable1724005000010";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_aurora_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_metrics (
          organization_id    String,
          workspace_id       String,
          cluster_identifier String,
          instance_identifier LowCardinality(String),
          metric_name        LowCardinality(String),
          metric_category    LowCardinality(String),
          value              Float64,
          unit               LowCardinality(String),
          dimensions         Map(String, String),
          timestamp          DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_aurora_metrics_timestamp",          column: "timestamp",           type: "minmax" },
      { name: "idx_aurora_metrics_cluster_identifier", column: "cluster_identifier",  type: "bloom_filter" },
      { name: "idx_aurora_metrics_instance_identifier", column: "instance_identifier", type: "bloom_filter" },
      { name: "idx_aurora_metrics_metric_name",        column: "metric_name",         type: "set(64)" },
      { name: "idx_aurora_metrics_metric_category",    column: "metric_category",     type: "set(32)" },
      { name: "idx_aurora_metrics_org_id",             column: "organization_id",     type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_aurora_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_aurora_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_aurora_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_metrics`,
    });
    this.log("db_aurora_metrics table dropped");
  }
}
