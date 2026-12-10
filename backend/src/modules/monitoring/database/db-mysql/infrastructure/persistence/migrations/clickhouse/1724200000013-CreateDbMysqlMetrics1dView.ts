import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMysqlMetrics1dView1724200000013 extends BaseClickHouseMigration {
  name = "CreateDbMysqlMetrics1dView1724200000013";
  moduleName = "monitoring-db-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mysql_metrics_1d materialized view...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_mysql_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, workspace_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 730 DAY
        AS SELECT
          toStartOfDay(timestamp) AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          metric_name,
          avgState(metric_value) AS avg_value,
          minState(metric_value) AS min_value,
          maxState(metric_value) AS max_value,
          quantileState(0.95)(metric_value) AS p95_value,
          countState(metric_value) AS count_value
        FROM ${database}.db_mysql_metrics
        GROUP BY timestamp, organization_id, workspace_id, instance_id, metric_name
      `,
    });
    this.log("db_mysql_metrics_1d view created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.db_mysql_metrics_1d`,
    });
  }
}
