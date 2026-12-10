import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Kubernetes Metrics Interval Views
 *
 * Adds 5m, 15m, and 6h materialized views to fill interval gaps
 * between existing 1h and 1d views.
 */
export class AddK8sMetricsIntervalViews1711000000017 extends BaseClickHouseMigration {
  name = "AddK8sMetricsIntervalViews1711000000017";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating kubernetes_metrics 5m, 15m, 6h interval views...");

    // 5-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, five_minutes)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          cluster_id,
          resource_type,
          resource_name,
          namespace,
          metric_name,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY five_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // 15-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, fifteen_minutes)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          cluster_id,
          resource_type,
          resource_name,
          namespace,
          metric_name,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY fifteen_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // 6-hour rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_6h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, six_hours)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          cluster_id,
          resource_type,
          resource_name,
          namespace,
          metric_name,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY six_hours, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("Kubernetes metrics interval views created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping kubernetes_metrics interval views...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_metrics_6h`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_metrics_15m`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_metrics_5m`,
    });
    this.log("Kubernetes metrics interval views dropped");
  }
}
