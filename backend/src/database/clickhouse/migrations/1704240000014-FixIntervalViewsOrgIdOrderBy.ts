import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../shared/BaseClickHouseMigration";

/**
 * Fix ALL telemetry interval materialized views to include
 * organization_id in the ORDER BY clause.
 *
 * In AggregatingMergeTree / SummingMergeTree, the ORDER BY is the
 * sorting key and the merge key. When two rows share the same ORDER BY
 * key values, ClickHouse merges them during background part compaction:
 * aggregate states are combined and non-key columns (like organization_id)
 * get an arbitrary value.
 *
 * Because organization_id was MISSING from the ORDER BY, rows from
 * different organizations with the same (time_bucket, service, span,
 * status) were being merged into a single row. After merge:
 *   - Aggregate states from multiple orgs are corrupted (combined)
 *   - The organization_id column value becomes arbitrary
 *   - WHERE organization_id = X can miss rows or return wrong data
 *
 * This caused ALL traces (and logs, and 5m/15m/6h metrics) to disappear
 * when filtering by organization_id.
 *
 * Migration 1704240000008 previously fixed metrics_1m and metrics_1h.
 * Migration 1704240000013 recreated those with percentiles.
 * This migration fixes the REMAINING views:
 *   - traces: 5m, 15m, 6h, 1h
 *   - metrics: 5m, 15m, 6h, 1d
 *   - logs: 5m, 15m, 6h, 1h
 *   - service_error_rates_1h, service_latency_percentiles_1h
 *
 * NOTE: Existing MV data is dropped during recreation. Only NEW inserts
 * into the base tables will populate the fixed MVs. Historical data
 * remains available in the raw tables (traces, logs, metrics).
 */
export class FixIntervalViewsOrgIdOrderBy1704240000014 extends BaseClickHouseMigration {
  name = "FixIntervalViewsOrgIdOrderBy1704240000014";
  moduleName = "core";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log(
      "Recreating interval MVs with organization_id in ORDER BY...",
    );

    // ═══════════════════════════════════════════════════════════════════
    // TRACES — 5m (AggregatingMergeTree, full percentiles)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.traces_5m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.traces_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, five_minutes, service_name, span_name, workspace_id, tenant_id, status_code)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          service_name,
          span_name,
          status_code,
          organization_id,
          workspace_id,
          tenant_id,
          countState() AS count,
          avgState(duration_ns) AS avg_duration_ns,
          maxState(duration_ns) AS max_duration_ns,
          minState(duration_ns) AS min_duration_ns,
          quantileState(0.50)(duration_ns) AS p50_duration_ns,
          quantileState(0.75)(duration_ns) AS p75_duration_ns,
          quantileState(0.90)(duration_ns) AS p90_duration_ns,
          quantileState(0.95)(duration_ns) AS p95_duration_ns,
          quantileState(0.99)(duration_ns) AS p99_duration_ns
        FROM ${database}.traces
        GROUP BY five_minutes, service_name, span_name, status_code, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // TRACES — 15m
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.traces_15m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.traces_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (organization_id, fifteen_minutes, service_name, span_name, workspace_id, tenant_id, status_code)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          service_name,
          span_name,
          status_code,
          organization_id,
          workspace_id,
          tenant_id,
          countState() AS count,
          avgState(duration_ns) AS avg_duration_ns,
          maxState(duration_ns) AS max_duration_ns,
          minState(duration_ns) AS min_duration_ns,
          quantileState(0.50)(duration_ns) AS p50_duration_ns,
          quantileState(0.75)(duration_ns) AS p75_duration_ns,
          quantileState(0.90)(duration_ns) AS p90_duration_ns,
          quantileState(0.95)(duration_ns) AS p95_duration_ns,
          quantileState(0.99)(duration_ns) AS p99_duration_ns
        FROM ${database}.traces
        GROUP BY fifteen_minutes, service_name, span_name, status_code, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // TRACES — 6h
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.traces_6h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.traces_6h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (organization_id, six_hours, service_name, span_name, workspace_id, tenant_id, status_code)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          service_name,
          span_name,
          status_code,
          organization_id,
          workspace_id,
          tenant_id,
          countState() AS count,
          avgState(duration_ns) AS avg_duration_ns,
          maxState(duration_ns) AS max_duration_ns,
          minState(duration_ns) AS min_duration_ns,
          quantileState(0.50)(duration_ns) AS p50_duration_ns,
          quantileState(0.75)(duration_ns) AS p75_duration_ns,
          quantileState(0.90)(duration_ns) AS p90_duration_ns,
          quantileState(0.95)(duration_ns) AS p95_duration_ns,
          quantileState(0.99)(duration_ns) AS p99_duration_ns
        FROM ${database}.traces
        GROUP BY six_hours, service_name, span_name, status_code, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // TRACES — 1h (originally from migration 005, p50/p95/p99 only)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.traces_1h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.traces_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, hour, service_name, span_name, workspace_id, tenant_id, status_code)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          service_name,
          span_name,
          status_code,
          organization_id,
          workspace_id,
          tenant_id,
          countState() AS count,
          avgState(duration_ns) AS avg_duration_ns,
          maxState(duration_ns) AS max_duration_ns,
          minState(duration_ns) AS min_duration_ns,
          quantileState(0.50)(duration_ns) AS p50_duration_ns,
          quantileState(0.95)(duration_ns) AS p95_duration_ns,
          quantileState(0.99)(duration_ns) AS p99_duration_ns
        FROM ${database}.traces
        GROUP BY hour, service_name, span_name, status_code, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // METRICS — 5m (AggregatingMergeTree, full percentiles)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_5m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, five_minutes)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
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
        GROUP BY five_minutes, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // METRICS — 15m
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_15m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, fifteen_minutes)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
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
        GROUP BY fifteen_minutes, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // METRICS — 6h
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_6h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_6h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, six_hours)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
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
        GROUP BY six_hours, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // METRICS — 1d (originally from migration 005)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.metrics_1d`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (organization_id, service_name, metric_name, metric_type, workspace_id, tenant_id, day)
        AS SELECT
          toDate(timestamp) AS day,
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
        GROUP BY day, service_name, metric_name, metric_type, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // LOGS — 5m (SummingMergeTree)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.logs_5m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.logs_5m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, five_minutes, service_name, workspace_id, tenant_id, severity_text)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          service_name,
          severity_text,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS count
        FROM ${database}.logs
        GROUP BY five_minutes, service_name, severity_text, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // LOGS — 15m
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.logs_15m`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.logs_15m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (organization_id, fifteen_minutes, service_name, workspace_id, tenant_id, severity_text)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          service_name,
          severity_text,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS count
        FROM ${database}.logs
        GROUP BY fifteen_minutes, service_name, severity_text, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // LOGS — 6h
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.logs_6h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.logs_6h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (organization_id, six_hours, service_name, workspace_id, tenant_id, severity_text)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          service_name,
          severity_text,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS count
        FROM ${database}.logs
        GROUP BY six_hours, service_name, severity_text, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // LOGS — 1h (originally from migration 005)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.logs_1h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.logs_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, hour, service_name, workspace_id, tenant_id, severity_text)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          service_name,
          severity_text,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS count
        FROM ${database}.logs
        GROUP BY hour, service_name, severity_text, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // SERVICE ERROR RATES — 1h (originally from migration 005)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.service_error_rates_1h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_error_rates_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, hour, workspace_id, tenant_id, service_name)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          service_name,
          organization_id,
          workspace_id,
          tenant_id,
          count() AS total_requests,
          countIf(status_code = 'ERROR') AS error_count
        FROM ${database}.traces
        GROUP BY hour, service_name, organization_id, workspace_id, tenant_id
      `,
    });

    // ═══════════════════════════════════════════════════════════════════
    // SERVICE LATENCY PERCENTILES — 1h (originally from migration 005)
    // ═══════════════════════════════════════════════════════════════════
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.service_latency_percentiles_1h`,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_latency_percentiles_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, hour, workspace_id, tenant_id, service_name)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          service_name,
          organization_id,
          workspace_id,
          tenant_id,
          countState() AS request_count,
          avgState(duration_ns) AS avg_duration_ns,
          quantileState(0.50)(duration_ns) AS p50_duration_ns,
          quantileState(0.75)(duration_ns) AS p75_duration_ns,
          quantileState(0.90)(duration_ns) AS p90_duration_ns,
          quantileState(0.95)(duration_ns) AS p95_duration_ns,
          quantileState(0.99)(duration_ns) AS p99_duration_ns
        FROM ${database}.traces
        GROUP BY hour, service_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log(
      "All interval MVs recreated with organization_id in ORDER BY",
    );
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log(
      "Reverting interval MVs to versions WITHOUT organization_id in ORDER BY...",
    );

    // Drop the fixed MVs. The originals from migrations 005/006/007 would
    // need to be re-run to restore the previous (buggy) schema.
    const views = [
      "service_latency_percentiles_1h",
      "service_error_rates_1h",
      "logs_1h",
      "logs_6h",
      "logs_15m",
      "logs_5m",
      "metrics_1d",
      "metrics_6h",
      "metrics_15m",
      "metrics_5m",
      "traces_1h",
      "traces_6h",
      "traces_15m",
      "traces_5m",
    ];

    for (const view of views) {
      await client.command({
        query: `DROP VIEW IF EXISTS ${database}.${view}`,
      });
    }

    this.log(
      "Fixed interval MVs dropped (re-run migrations 005/006/007 to restore originals)",
    );
  }
}
