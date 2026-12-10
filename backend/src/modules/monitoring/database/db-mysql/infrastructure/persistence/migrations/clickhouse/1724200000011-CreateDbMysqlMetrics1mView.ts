import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMysqlMetrics1mView1724200000011 extends BaseClickHouseMigration {
  name = "CreateDbMysqlMetrics1mView1724200000011";
  moduleName = "monitoring-db-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mysql_metrics_1m materialized view...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mysql_metrics_1m_target (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          metric_name       LowCardinality(String),
          metric_value      Float64,
          metric_type       LowCardinality(String)
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_mysql_metrics_1m
        TO ${database}.db_mysql_metrics_1m_target
        AS SELECT
          toStartOfMinute(timestamp) AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          metric_name,
          avg(metric_value) AS metric_value,
          'gauge' AS metric_type
        FROM ${database}.db_mysql_metrics
        GROUP BY timestamp, organization_id, workspace_id, instance_id, metric_name
      `,
    });
    this.log("db_mysql_metrics_1m view created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.db_mysql_metrics_1m`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_mysql_metrics_1m_target`,
    });
  }
}
