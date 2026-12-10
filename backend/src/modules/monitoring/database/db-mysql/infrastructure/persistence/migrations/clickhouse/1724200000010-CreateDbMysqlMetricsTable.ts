import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMysqlMetricsTable1724200000010 extends BaseClickHouseMigration {
  name = "CreateDbMysqlMetricsTable1724200000010";
  moduleName = "monitoring-db-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mysql_metrics table...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mysql_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          metric_name       LowCardinality(String),
          metric_value      Float64,
          metric_type       LowCardinality(String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_mysql_metrics_ts", column: "timestamp", type: "minmax" },
      {
        name: "idx_mysql_metrics_instance",
        column: "instance_id",
        type: "bloom_filter",
      },
      {
        name: "idx_mysql_metrics_metric",
        column: "metric_name",
        type: "set(64)",
      },
      {
        name: "idx_mysql_metrics_org",
        column: "organization_id",
        type: "bloom_filter",
      },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_mysql_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {}
    }
    this.log("db_mysql_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_mysql_metrics`,
    });
  }
}
