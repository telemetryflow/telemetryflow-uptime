import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMssqlWaits1724011000014 extends BaseClickHouseMigration {
  name = "CreateDbMssqlWaits1724011000014";
  moduleName = "monitoring-db-mssql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mssql_waits table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_waits (
          timestamp              DateTime64(3),
          instance_id            UUID,
          wait_type              LowCardinality(String),
          wait_category          LowCardinality(String),
          waiting_tasks_count    UInt64,
          wait_time_ms           UInt64,
          signal_wait_time_ms    UInt64,
          resource_wait_time_ms  UInt64,
          max_wait_time_ms       UInt64,
          organization_id        String,
          workspace_id           String,
          tenant_id              String
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, wait_type, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("db_mssql_waits table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mssql_waits table...");
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_mssql_waits` });
    this.log("db_mssql_waits table dropped");
  }
}
