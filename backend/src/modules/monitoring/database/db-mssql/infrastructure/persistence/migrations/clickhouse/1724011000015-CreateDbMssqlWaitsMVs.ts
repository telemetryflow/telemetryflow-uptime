import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMssqlWaitsMv1724011000015 extends BaseClickHouseMigration {
  name = "CreateDbMssqlWaitsMv1724011000015";
  moduleName = "monitoring-db-mssql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mssql_waits rollup tables and MVs...");

    // 1-hour target table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_waits_1h (
          timestamp              DateTime,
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
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (instance_id, wait_type, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mssql_waits_1h
        TO ${database}.db_mssql_waits_1h AS
        SELECT
          toStartOfHour(timestamp)  AS timestamp,
          instance_id,
          wait_type,
          wait_category,
          sum(waiting_tasks_count)  AS waiting_tasks_count,
          sum(wait_time_ms)         AS wait_time_ms,
          sum(signal_wait_time_ms)  AS signal_wait_time_ms,
          sum(resource_wait_time_ms) AS resource_wait_time_ms,
          max(max_wait_time_ms)     AS max_wait_time_ms,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_mssql_waits
        GROUP BY timestamp, instance_id, wait_type, wait_category, organization_id, workspace_id, tenant_id
      `,
    });

    // 1-day target table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mssql_waits_1d (
          timestamp              DateTime,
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
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (instance_id, wait_type, wait_category, organization_id, workspace_id, tenant_id, timestamp)
        TTL timestamp + INTERVAL 730 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mssql_waits_1d
        TO ${database}.db_mssql_waits_1d AS
        SELECT
          toStartOfDay(timestamp)  AS timestamp,
          instance_id,
          wait_type,
          wait_category,
          sum(waiting_tasks_count)  AS waiting_tasks_count,
          sum(wait_time_ms)         AS wait_time_ms,
          sum(signal_wait_time_ms)  AS signal_wait_time_ms,
          sum(resource_wait_time_ms) AS resource_wait_time_ms,
          max(max_wait_time_ms)     AS max_wait_time_ms,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_mssql_waits
        GROUP BY timestamp, instance_id, wait_type, wait_category, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("db_mssql_waits rollup tables and MVs created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mssql_waits rollup tables and MVs...");
    for (const view of ["mv_db_mssql_waits_1d", "mv_db_mssql_waits_1h"]) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.${view}` });
    }
    for (const table of ["db_mssql_waits_1d", "db_mssql_waits_1h"]) {
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.${table}` });
    }
    this.log("db_mssql_waits rollup tables and MVs dropped");
  }
}
