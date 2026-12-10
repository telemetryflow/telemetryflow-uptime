import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateRdsMysqlMetricsTable1724004000010 extends BaseClickHouseMigration {
  name = "CreateRdsMysqlMetricsTable1724004000010";
  moduleName = "monitoring-db-aws-rds-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_mysql_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_mysql_metrics (
          organization_id      String,
          workspace_id         String,
          instance_id          LowCardinality(String),
          db_instance_identifier LowCardinality(String),
          metric_name          LowCardinality(String),
          source               LowCardinality(String),
          value                Float64,
          unit                 LowCardinality(String),
          dimensions           Map(String, String),
          timestamp            DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_rds_mysql_metrics_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_rds_mysql_metrics_instance_id", column: "instance_id", type: "bloom_filter" },
      { name: "idx_rds_mysql_metrics_metric_name", column: "metric_name", type: "set(64)" },
      { name: "idx_rds_mysql_metrics_source", column: "source", type: "set(16)" },
      { name: "idx_rds_mysql_metrics_org_id", column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_rds_mysql_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {}
    }

    this.log("db_rds_mysql_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_rds_mysql_metrics` });
  }
}
