import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMssqlQueries1724011000012 extends BaseClickHouseMigration {
  name = "CreateDbMssqlQueries1724011000012";
  moduleName = "monitoring-db-mssql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mssql_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_queries (
          timestamp             DateTime64(3),
          instance_id           UUID,
          query_hash            String,
          query_plan_hash       String,
          sql_text              String,
          database_name         LowCardinality(String),
          execution_count       UInt64,
          total_worker_time_us  UInt64,
          total_elapsed_time_us UInt64,
          total_logical_reads   UInt64,
          total_logical_writes  UInt64,
          total_physical_reads  UInt64,
          total_rows            UInt64,
          total_grant_kb        UInt64,
          avg_worker_time_us    UInt64,
          avg_elapsed_time_us   UInt64,
          avg_logical_reads     UInt64,
          organization_id       String,
          workspace_id          String,
          tenant_id             String
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, query_hash, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("db_mssql_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mssql_queries table...");
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_mssql_queries` });
    this.log("db_mssql_queries table dropped");
  }
}
