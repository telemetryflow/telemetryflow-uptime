import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Signal Correlations Interval Views
 *
 * Adds 5m, 15m, and 1h materialized views for correlation type counts.
 * Correlations have a 7d TTL so shorter intervals are most useful.
 */
export class AddCorrelationsIntervalViews1708000000021 extends BaseClickHouseMigration {
  name = "AddCorrelationsIntervalViews1708000000021";
  moduleName = "telemetry-correlations";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating signal_correlations 5m, 15m, 1h interval views...");

    // 5-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.signal_correlations_5m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(five_minutes)
        ORDER BY (five_minutes, service_name, organization_id, workspace_id, tenant_id, correlation_type)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          service_name,
          correlation_type,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS count
        FROM ${database}.signal_correlations
        GROUP BY five_minutes, service_name, correlation_type, organization_id, workspace_id, tenant_id
      `,
    });

    // 15-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.signal_correlations_15m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(fifteen_minutes)
        ORDER BY (fifteen_minutes, service_name, organization_id, workspace_id, tenant_id, correlation_type)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          service_name,
          correlation_type,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS count
        FROM ${database}.signal_correlations
        GROUP BY fifteen_minutes, service_name, correlation_type, organization_id, workspace_id, tenant_id
      `,
    });

    // 1-hour rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.signal_correlations_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(hour)
        ORDER BY (hour, service_name, organization_id, workspace_id, tenant_id, correlation_type)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          service_name,
          correlation_type,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS count
        FROM ${database}.signal_correlations
        GROUP BY hour, service_name, correlation_type, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("Signal correlations interval views created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping signal_correlations interval views...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.signal_correlations_1h`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.signal_correlations_15m`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.signal_correlations_5m`,
    });
    this.log("Signal correlations interval views dropped");
  }
}
