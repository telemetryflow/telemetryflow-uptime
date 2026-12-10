import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateExemplarsTable1708000000010 extends BaseClickHouseMigration {
  name = "CreateExemplarsTable1708000000010";
  moduleName = "telemetry-exemplars";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating exemplars table in ClickHouse...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.exemplars (
          timestamp DateTime64(3),
          metric_name LowCardinality(String),
          value Float64,
          trace_id String,
          span_id String,
          labels Map(String, String),
          filtered_labels Map(String, String),
          service_name LowCardinality(String),
          organization_id UUID,
          workspace_id UUID,
          tenant_id UUID
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (metric_name, timestamp, trace_id)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
      `,
    });

    this.log("Exemplars table created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping exemplars table from ClickHouse...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.exemplars`,
    });
    this.log("Exemplars table dropped");
  }
}
