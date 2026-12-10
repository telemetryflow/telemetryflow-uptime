import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateK8sMetricsViews1711000000016 extends BaseClickHouseMigration {
  name = "CreateK8sMetricsViews1711000000016";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log(
      "Creating kubernetes_metrics_1h materialized view in ClickHouse...",
    );

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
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
        GROUP BY hour, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("kubernetes_metrics_1h materialized view created successfully");

    this.log(
      "Creating kubernetes_metrics_1d materialized view in ClickHouse...",
    );

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, day)
        AS SELECT
          toDate(timestamp) AS day,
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
        GROUP BY day, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("kubernetes_metrics_1d materialized view created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log(
      "Dropping kubernetes_metrics_1d materialized view from ClickHouse...",
    );
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_metrics_1d`,
    });
    this.log("kubernetes_metrics_1d materialized view dropped");

    this.log(
      "Dropping kubernetes_metrics_1h materialized view from ClickHouse...",
    );
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_metrics_1h`,
    });
    this.log("kubernetes_metrics_1h materialized view dropped");
  }
}
