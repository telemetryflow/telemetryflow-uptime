import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateK8sMetricsTable1711000000015 extends BaseClickHouseMigration {
  name = "CreateK8sMetricsTable1711000000015";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating kubernetes_metrics table in ClickHouse...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.kubernetes_metrics (
          timestamp DateTime64(3),
          cluster_id UUID,
          resource_type LowCardinality(String),
          resource_name String,
          namespace String,
          metric_name LowCardinality(String),
          value Float64,
          labels Map(String, String),
          organization_id String,
          workspace_id String DEFAULT '',
          tenant_id String DEFAULT ''
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (cluster_id, resource_type, resource_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });

    this.log("Kubernetes metrics table created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping kubernetes_metrics table from ClickHouse...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.kubernetes_metrics`,
    });
    this.log("Kubernetes metrics table dropped");
  }
}
