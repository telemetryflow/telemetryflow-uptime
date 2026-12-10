import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * ClickHouse DB-monitoring metrics — 5m catalog rollup (Metrics Explorer accel).
 *
 * `db_clickhouse_metrics` (~4M rows/hr) is the second of the two highest-volume
 * metric tables scanned by the Metrics Explorer catalog
 * (`TelemetryTableService.queryMetricsCatalog`). Scanning it raw pushed the
 * catalog past its 60s guard. The existing _1m/_1h/_1d AggregatingMergeTree
 * rollups (CreateDbClickhouseMetricsMv / ReengineDbClickhouseMetricsRollupsAgg)
 * drop `metric_type`, so the catalog's Type column cannot be sourced from them.
 *
 * This dedicated 5m rollup carries `metric_type` (so the catalog Type column is
 * preserved) and is keyed `(organization_id, metric_name, instance_id,
 * five_minutes)` to match the `metrics_5m` pattern and keep the org-scoped
 * per-metric_name read cheap. Forward-only (fills from the next insert).
 *
 * NOTE: must run AFTER CreateDbClickhouseMetrics1724007000010 (the source
 * table). The runner sorts globally by the numeric timestamp in the class name,
 * so this lives in the db-clickhouse module (1724007*) — NOT the core set
 * (1704*), which would sort before the base table and fail with UNKNOWN_TABLE.
 */
export class CreateDbClickhouseMetricsCatalogRollup1724007000015 extends BaseClickHouseMigration {
  name = "CreateDbClickhouseMetricsCatalogRollup1724007000015";
  moduleName = "monitoring-db-clickhouse";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_clickhouse_metrics_5m catalog rollup (carries metric_type)...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_clickhouse_metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, metric_name, instance_id, five_minutes)
        -- workspace_id (1:1 with instance_id) and metric_type (1:1 with
        -- metric_name) are carried for the catalog but are functionally
        -- dependent on the sort key, so they are intentionally kept out of the
        -- minimal pruning key. ClickHouse 26.x requires this to be explicit.
        SETTINGS allow_dimensions_outside_sorting_key = 1
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          organization_id,
          workspace_id,
          metric_name,
          metric_type,
          instance_id,
          avgState(metric_value) AS avg_value,
          countState() AS count
        FROM ${database}.db_clickhouse_metrics
        GROUP BY five_minutes, organization_id, workspace_id, metric_name, metric_type, instance_id
      `,
    });
    this.log("db_clickhouse_metrics_5m created (forward-only)");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_clickhouse_metrics_5m` });
  }
}
