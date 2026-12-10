import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Creates the kubernetes_pod_logs table and a daily rollup materialized view.
 *
 * Table design:
 *  - One row per log line collected by the TFO Agent KUBERNETES-POD-LOGS collector
 *  - deployment_name populated at ingest time from pod owner references / labels
 *  - node_name populated from the sync payload's pod.node field
 *  - Filtered queries supported: by cluster, namespace, pod, container, node, deployment
 *  - TTL 7 days (log data is high-volume and time-sensitive)
 *
 * Materialized view (daily log count):
 *  - kubernetes_pod_logs_daily_count — for log-volume trend charts
 */
export class CreateK8sPodLogsTable1711000000023 extends BaseClickHouseMigration {
  name = "CreateK8sPodLogsTable1711000000023";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating kubernetes_pod_logs table in ClickHouse...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.kubernetes_pod_logs (
          timestamp        DateTime64(3),
          cluster_id       UUID,
          organization_id  String,
          workspace_id     String DEFAULT '',
          namespace        LowCardinality(String),
          pod_name         String,
          container_name   LowCardinality(String),
          node_name        String DEFAULT '',
          deployment_name  String DEFAULT '',
          log_line         String,
          labels           Map(String, String)
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (cluster_id, namespace, pod_name, container_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("Creating kubernetes_pod_logs_daily_count materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_pod_logs_daily_count
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(day)
        ORDER BY (cluster_id, namespace, pod_name, container_name, organization_id, node_name, deployment_name, day)
        TTL toDateTime(day) + INTERVAL 30 DAY
        AS SELECT
          toStartOfDay(timestamp)  AS day,
          cluster_id,
          organization_id,
          namespace,
          pod_name,
          container_name,
          node_name,
          deployment_name,
          count()                  AS log_count
        FROM ${database}.kubernetes_pod_logs
        GROUP BY day, cluster_id, organization_id, namespace, pod_name, container_name, node_name, deployment_name
      `,
    });

    this.log("kubernetes_pod_logs table and MV created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping kubernetes_pod_logs MV and table...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_pod_logs_daily_count`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.kubernetes_pod_logs`,
    });
    this.log("kubernetes_pod_logs dropped");
  }
}
