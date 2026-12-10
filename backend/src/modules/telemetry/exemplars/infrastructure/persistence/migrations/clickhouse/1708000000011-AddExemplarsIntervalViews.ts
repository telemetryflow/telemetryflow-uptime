import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Exemplars Interval Views
 *
 * Adds 5m, 15m, and 1h materialized views for exemplar metric linkage stats.
 * Exemplars have a 7d TTL so shorter intervals are most useful.
 */
export class AddExemplarsIntervalViews1708000000011 extends BaseClickHouseMigration {
  name = "AddExemplarsIntervalViews1708000000011";
  moduleName = "telemetry-exemplars";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating exemplars 5m, 15m, 1h interval views...");

    // 5-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.exemplars_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(five_minutes)
        ORDER BY (metric_name, service_name, organization_id, workspace_id, tenant_id, five_minutes)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          metric_name,
          service_name,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.exemplars
        GROUP BY five_minutes, metric_name, service_name, organization_id, workspace_id, tenant_id
      `,
    });

    // 15-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.exemplars_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(fifteen_minutes)
        ORDER BY (metric_name, service_name, organization_id, workspace_id, tenant_id, fifteen_minutes)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          metric_name,
          service_name,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.exemplars
        GROUP BY fifteen_minutes, metric_name, service_name, organization_id, workspace_id, tenant_id
      `,
    });

    // 1-hour rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.exemplars_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(hour)
        ORDER BY (metric_name, service_name, organization_id, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          metric_name,
          service_name,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.exemplars
        GROUP BY hour, metric_name, service_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("Exemplars interval views created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping exemplars interval views...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.exemplars_1h`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.exemplars_15m`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.exemplars_5m`,
    });
    this.log("Exemplars interval views dropped");
  }
}
