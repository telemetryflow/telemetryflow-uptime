import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../shared/BaseClickHouseMigration";

/**
 * Add percentile quantileState columns to metrics_1m and metrics_1h.
 *
 * Previously, only metrics_5m / metrics_15m / metrics_6h had percentile
 * columns (added in migration 007).  metrics_1m and metrics_1h were
 * recreated in migration 008 (to add organization_id) but WITHOUT
 * percentiles.  This caused TelemetryGraph.queryMetricsPercentiles() to
 * emit quantileMerge() against non-existent columns when the time range
 * resolved to the 1m or 1h view, returning empty graphs.
 *
 * This migration recreates both views WITH the full set of percentile
 * columns, matching the schema already used by metrics_5m.
 */
export class AddPercentilesToMetrics1m1h1704240000013 extends BaseClickHouseMigration {
  name = "AddPercentilesToMetrics1m1h1704240000013";
  moduleName = "core";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log(
      "Recreating metrics_1m and metrics_1h with percentile columns...",
    );

    // ═══════════════════════════════════════════════════════════════════════
    // metrics_1m — 1-minute rollup with percentiles
    // ═══════════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_1m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(minute)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, minute)
        AS SELECT
          toStartOfMinute(timestamp) AS minute,
          service_name,
          metric_name,
          metric_type,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          sumState(value) AS sum_value,
          countState() AS count,
          quantileState(0.50)(value) AS p50_value,
          quantileState(0.75)(value) AS p75_value,
          quantileState(0.90)(value) AS p90_value,
          quantileState(0.95)(value) AS p95_value,
          quantileState(0.99)(value) AS p99_value
        FROM ${database}.metrics
        GROUP BY minute, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════════
    // metrics_1h — 1-hour rollup with percentiles
    // ═══════════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_1h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          service_name,
          metric_name,
          metric_type,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          sumState(value) AS sum_value,
          countState() AS count,
          quantileState(0.50)(value) AS p50_value,
          quantileState(0.75)(value) AS p75_value,
          quantileState(0.90)(value) AS p90_value,
          quantileState(0.95)(value) AS p95_value,
          quantileState(0.99)(value) AS p99_value
        FROM ${database}.metrics
        GROUP BY hour, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("metrics_1m and metrics_1h recreated with percentile columns");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log(
      "Reverting metrics_1m and metrics_1h to versions without percentiles...",
    );

    // metrics_1m — without percentiles (matches post-migration-008 schema)
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_1m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(minute)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, minute)
        AS SELECT
          toStartOfMinute(timestamp) AS minute,
          service_name,
          metric_name,
          metric_type,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          sumState(value) AS sum_value,
          countState() AS count
        FROM ${database}.metrics
        GROUP BY minute, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    // metrics_1h — without percentiles (matches post-migration-008 schema)
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_1h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          service_name,
          metric_name,
          metric_type,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          sumState(value) AS sum_value,
          countState() AS count
        FROM ${database}.metrics
        GROUP BY hour, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("metrics_1m and metrics_1h reverted (no percentile columns)");
  }
}
