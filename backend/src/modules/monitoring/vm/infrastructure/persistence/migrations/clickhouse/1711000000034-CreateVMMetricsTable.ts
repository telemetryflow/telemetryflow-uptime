import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateVMMetricsTable1711000000034 extends BaseClickHouseMigration {
  name = "CreateVMMetricsTable1711000000034";
  moduleName = "monitoring-vm";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating vm_metrics table in ClickHouse...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.vm_metrics (
          timestamp DateTime64(3),
          vm_id UUID,
          metric_name LowCardinality(String),
          value Float64,
          unit LowCardinality(String),
          labels Map(String, String),
          organization_id UUID,
          workspace_id UUID,
          tenant_id UUID
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (vm_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });

    this.log("VM metrics table created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping vm_metrics table from ClickHouse...");
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.vm_metrics` });
    this.log("VM metrics table dropped");
  }
}
