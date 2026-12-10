import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMssqlQueriesMv1724011000013 extends BaseClickHouseMigration {
  name = "CreateDbMssqlQueriesMv1724011000013";
  moduleName = "monitoring-db-mssql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mssql_queries_1h rollup table and MV...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_queries_1h (
          timestamp             DateTime,
          instance_id           UUID,
          query_hash            String,
          database_name         LowCardinality(String),
          sql_text              String,
          execution_count       UInt64,
          total_worker_time_us  UInt64,
          total_logical_reads   UInt64,
          total_elapsed_time_us UInt64,
          organization_id       String,
          workspace_id          String,
          tenant_id             String
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (instance_id, query_hash, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mssql_queries_1h
        TO ${database}.db_mssql_queries_1h AS
        SELECT
          toStartOfHour(timestamp) AS timestamp,
          instance_id,
          query_hash,
          database_name,
          any(sql_text)           AS sql_text,
          sum(execution_count)    AS execution_count,
          sum(total_worker_time_us)  AS total_worker_time_us,
          sum(total_logical_reads)   AS total_logical_reads,
          sum(total_elapsed_time_us) AS total_elapsed_time_us,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_mssql_queries
        GROUP BY timestamp, instance_id, query_hash, database_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("db_mssql_queries_1h rollup table and MV created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mssql_queries_1h rollup table and MV...");
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.mv_db_mssql_queries_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_mssql_queries_1h` });
    this.log("db_mssql_queries_1h rollup table and MV dropped");
  }
}
