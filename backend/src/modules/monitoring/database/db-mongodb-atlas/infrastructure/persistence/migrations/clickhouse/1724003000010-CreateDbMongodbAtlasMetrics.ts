import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMongodbAtlasMetrics1724003000010 extends BaseClickHouseMigration {
  name = "CreateDbMongodbAtlasMetrics1724003000010";
  moduleName = "monitoring-db-mongodb-atlas";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mongodb_atlas_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_atlas_metrics (
          timestamp            DateTime64(3),
          organization_id      String,
          workspace_id         String,
          connection_id        String,
          cluster_name         String,
          process_id           String,
          measurement_name     LowCardinality(String),
          measurement_value    Float64,
          units                LowCardinality(String),
          labels               Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, workspace_id, connection_id, cluster_name, measurement_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_atlas_metrics_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_atlas_metrics_connection_id", column: "connection_id", type: "bloom_filter" },
      { name: "idx_atlas_metrics_cluster_name", column: "cluster_name", type: "bloom_filter" },
      { name: "idx_atlas_metrics_measurement", column: "measurement_name", type: "set(64)" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_mongodb_atlas_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {}
    }

    this.log("db_mongodb_atlas_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_mongodb_atlas_metrics` });
  }
}
