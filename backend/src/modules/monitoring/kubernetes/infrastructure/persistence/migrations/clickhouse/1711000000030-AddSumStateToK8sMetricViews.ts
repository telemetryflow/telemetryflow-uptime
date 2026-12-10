import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Add `sumState(value) AS sum_value` to all 6 kubernetes_metrics materialized views.
 *
 * **Why this is needed:**
 *
 * The K8S metrics fall into three OTEL data types:
 *
 * 1. **Gauge** (cpu.usage, memory.usage, capacity, status, phase):
 *    Current snapshot values — `avgMerge(avg_value)` is correct.
 *
 * 2. **Counter/Sum** (restart_count, network bytes, disk bytes, oom_killed,
 *    pod.count, qos_class count, status_reason count):
 *    Cumulative or event-count values — need `sumMerge(sum_value)` to
 *    aggregate correctly across time buckets. Using `avg` on counters
 *    produces meaningless results.
 *
 * 3. **Categorical markers** (qos_class, status_reason, container.status):
 *    Inserted with `value: 1` per occurrence; `sum` gives the count of
 *    occurrences per label value (e.g., 5 pods in "BestEffort" QoS class).
 *
 * The graph registry now uses `sum()` aggregation for counter/categorical
 * metrics, which maps to `sumMerge(sum_value)` in `metricsAggMerge()`.
 * Without this column the MV query would fail with "column not found".
 *
 * This migration drops and recreates all 6 MVs. Existing aggregate state
 * is lost — MVs rebuild from new inserts only.
 */
export class AddSumStateToK8sMetricViews1711000000030 extends BaseClickHouseMigration {
  name = "AddSumStateToK8sMetricViews1711000000030";
  moduleName = "monitoring-kubernetes";

  private readonly VIEWS = [
    "kubernetes_metrics_1m",
    "kubernetes_metrics_5m",
    "kubernetes_metrics_15m",
    "kubernetes_metrics_1h",
    "kubernetes_metrics_6h",
    "kubernetes_metrics_1d",
  ];

  /** Shared SELECT + GROUP BY columns (excluding timestamp alias). */
  private readonly COLS =
    "cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id";

  private readonly AGG_COLS = `
          avgState(value)  AS avg_value,
          sumState(value)  AS sum_value,
          minState(value)  AS min_value,
          maxState(value)  AS max_value,
          countState()     AS count`;

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Adding sumState(value) to all kubernetes_metrics MVs...");

    // ── Step 1: Drop all 6 MVs ──────────────────────────────────────────
    for (const view of this.VIEWS) {
      await this.dropViewIfExists(client, database, view);
    }

    // ── Step 2: Recreate 1m ─────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_1m with sum_value...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(one_minute)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id, one_minute)
        TTL one_minute + INTERVAL 2 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS one_minute,
          ${this.COLS},
          ${this.AGG_COLS}
        FROM ${database}.kubernetes_metrics
        GROUP BY one_minute, ${this.COLS}
      `,
    });

    // ── Step 3: Recreate 5m ─────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_5m with sum_value...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id, five_minutes)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          ${this.COLS},
          ${this.AGG_COLS}
        FROM ${database}.kubernetes_metrics
        GROUP BY five_minutes, ${this.COLS}
      `,
    });

    // ── Step 4: Recreate 15m ────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_15m with sum_value...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id, fifteen_minutes)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          ${this.COLS},
          ${this.AGG_COLS}
        FROM ${database}.kubernetes_metrics
        GROUP BY fifteen_minutes, ${this.COLS}
      `,
    });

    // ── Step 5: Recreate 1h ─────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_1h with sum_value...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          ${this.COLS},
          ${this.AGG_COLS}
        FROM ${database}.kubernetes_metrics
        GROUP BY hour, ${this.COLS}
      `,
    });

    // ── Step 6: Recreate 6h ─────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_6h with sum_value...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_6h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id, six_hours)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          ${this.COLS},
          ${this.AGG_COLS}
        FROM ${database}.kubernetes_metrics
        GROUP BY six_hours, ${this.COLS}
      `,
    });

    // ── Step 7: Recreate 1d ─────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_1d with sum_value...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id, day)
        AS SELECT
          toDate(timestamp) AS day,
          ${this.COLS},
          ${this.AGG_COLS}
        FROM ${database}.kubernetes_metrics
        GROUP BY day, ${this.COLS}
      `,
    });

    this.log(
      "All 6 kubernetes_metrics MVs recreated with sumState(value) column.",
    );
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting: dropping MVs with sum_value...");
    for (const view of this.VIEWS) {
      await this.dropViewIfExists(client, database, view);
    }
    // Previous migration (1711000000029) will recreate MVs without sum_value
    this.log(
      "MVs dropped. Re-run migration 1711000000029 to restore previous schema.",
    );
  }
}
