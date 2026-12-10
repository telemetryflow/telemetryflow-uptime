import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMssqlMetrics1724011000010 extends BaseClickHouseMigration {
  name = "CreateDbMssqlMetrics1724011000010";
  moduleName = "monitoring-db-mssql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mssql_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_metrics (
          timestamp         DateTime64(3),
          instance_id       UUID,
          metric_name       LowCardinality(String),
          value             Float64,
          labels            Map(String, String),
          organization_id   String,
          workspace_id      String,
          tenant_id         String
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_mssql_metrics_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_mssql_metrics_instance", column: "instance_id", type: "bloom_filter" },
      { name: "idx_mssql_metrics_metric", column: "metric_name", type: "set(128)" },
      { name: "idx_mssql_metrics_org", column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_mssql_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {}
    }

    this.log("db_mssql_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mssql_metrics table...");
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_mssql_metrics` });
    this.log("db_mssql_metrics table dropped");
  }
}
