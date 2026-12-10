import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbCockroachdbMetrics17240080000010 extends BaseClickHouseMigration {
  name = "CreateDbCockroachdbMetrics17240080000010";
  moduleName = "monitoring-db-cockroachdb";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_cockroachdb_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_cockroachdb_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          node_id           String,
          store_id          String,
          metric_name       LowCardinality(String),
          metric_value      Float64,
          metric_type       LowCardinality(String),
          labels            Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, node_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_crdb_metrics_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_crdb_metrics_instance_id", column: "instance_id", type: "bloom_filter" },
      { name: "idx_crdb_metrics_node_id", column: "node_id", type: "bloom_filter" },
      { name: "idx_crdb_metrics_metric_name", column: "metric_name", type: "set(64)" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_cockroachdb_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_cockroachdb_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_cockroachdb_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_cockroachdb_metrics`,
    });
    this.log("db_cockroachdb_metrics table dropped");
  }
}
