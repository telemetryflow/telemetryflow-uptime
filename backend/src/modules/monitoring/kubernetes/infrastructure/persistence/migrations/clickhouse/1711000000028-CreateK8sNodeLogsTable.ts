import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Creates the kubernetes_node_logs table and a daily rollup materialized view.
 *
 * Table design:
 *  - One row per log line collected from K8s node system services
 *  - Sources: kubelet, kube-proxy, containerd (configurable in agent)
 *  - Collected via K8S API node proxy or hostPath DaemonSet mount
 *  - TTL 7 days (node logs are high-volume)
 *
 * Materialized view (daily log count):
 *  - kubernetes_node_logs_daily_count — for node log-volume trend charts
 */
export class CreateK8sNodeLogsTable1711000000028 extends BaseClickHouseMigration {
  name = "CreateK8sNodeLogsTable1711000000028";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating kubernetes_node_logs table in ClickHouse...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.kubernetes_node_logs (
          timestamp        DateTime64(3),
          cluster_id       UUID,
          organization_id  String,
          workspace_id     String DEFAULT '',
          node_name        String,
          source           LowCardinality(String),
          log_line         String
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (cluster_id, node_name, source, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("Creating kubernetes_node_logs_daily_count materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_node_logs_daily_count
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(day)
        ORDER BY (cluster_id, node_name, source, organization_id, day)
        TTL toDateTime(day) + INTERVAL 30 DAY
        AS SELECT
          toStartOfDay(timestamp)  AS day,
          cluster_id,
          organization_id,
          node_name,
          source,
          count()                  AS log_count
        FROM ${database}.kubernetes_node_logs
        GROUP BY day, cluster_id, organization_id, node_name, source
      `,
    });

    this.log("kubernetes_node_logs table and MV created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping kubernetes_node_logs MV and table...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_node_logs_daily_count`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.kubernetes_node_logs`,
    });
    this.log("kubernetes_node_logs dropped");
  }
}
