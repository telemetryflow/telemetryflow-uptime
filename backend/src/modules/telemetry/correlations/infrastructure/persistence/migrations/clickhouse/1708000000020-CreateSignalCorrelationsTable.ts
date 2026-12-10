import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateSignalCorrelationsTable1708000000020 extends BaseClickHouseMigration {
  name = "CreateSignalCorrelationsTable1708000000020";
  moduleName = "telemetry-correlations";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating signal_correlations table in ClickHouse...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.signal_correlations (
          timestamp DateTime64(3),
          correlation_id String,
          trace_id Nullable(String),
          span_id Nullable(String),
          log_id Nullable(String),
          metric_name Nullable(String),
          service_name LowCardinality(String),
          correlation_type LowCardinality(String),
          labels Map(String, String),
          organization_id UUID,
          workspace_id UUID,
          tenant_id UUID
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (service_name, correlation_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
      `,
    });

    this.log("Signal correlations table created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping signal_correlations table from ClickHouse...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.signal_correlations`,
    });
    this.log("Signal correlations table dropped");
  }
}
