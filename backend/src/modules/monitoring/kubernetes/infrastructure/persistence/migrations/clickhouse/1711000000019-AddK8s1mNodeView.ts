import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Kubernetes Metrics 1-Minute Node View
 *
 * Adds a 1-minute materialized view for fine-grained per-node real-time graphs.
 * Existing views: 5m, 15m, 1h, 6h, 1d (too coarse for live node monitoring).
 * This view provides 60 data points per hour for smooth per-node time series.
 *
 * Interval → MV selection:
 *   live / 1h  → kubernetes_metrics_1m  (60 points per hour)
 *   3h         → kubernetes_metrics_5m  (36 points)
 *   6h         → kubernetes_metrics_1h  (6 points)
 *   24h        → kubernetes_metrics_6h  (4 points)
 *   7d         → kubernetes_metrics_1d  (7 points)
 */
export class AddK8s1mNodeView1711000000019 extends BaseClickHouseMigration {
  name = "AddK8s1mNodeView1711000000019";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating kubernetes_metrics_1m materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(one_minute)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id, one_minute)
        TTL one_minute + INTERVAL 2 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS one_minute,
          cluster_id,
          resource_type,
          resource_name,
          namespace,
          metric_name,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value)   AS avg_value,
          minState(value)   AS min_value,
          maxState(value)   AS max_value,
          countState()      AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY
          one_minute, cluster_id, resource_type, resource_name,
          namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("kubernetes_metrics_1m materialized view created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping kubernetes_metrics_1m materialized view...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_metrics_1m`,
    });
    this.log("kubernetes_metrics_1m dropped");
  }
}
