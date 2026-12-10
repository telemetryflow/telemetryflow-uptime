import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Add `labels` column to all 6 kubernetes_metrics materialized views.
 *
 * The original MVs (recreated in migration 1711000000025) aggregate by
 * resource_name + metric_name but do NOT include the `labels` Map column.
 * This means queries that need label-based grouping (e.g. labels['code'],
 * labels['verb'], labels['rcode']) cannot use MVs and must fall back to
 * the raw table.
 *
 * This migration drops and recreates all 6 MVs with `labels` in:
 * - SELECT list
 * - GROUP BY clause
 * - ORDER BY key
 *
 * NOTE: Existing MV aggregate state is lost — MVs will rebuild from new inserts.
 */
export class AddLabelsToK8sMetricViews1711000000029 extends BaseClickHouseMigration {
  name = "AddLabelsToK8sMetricViews1711000000029";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Adding labels column to all kubernetes_metrics MVs...");

    // ── Step 1: Drop all 6 MVs ──────────────────────────────────────────────
    const views = [
      "kubernetes_metrics_1m",
      "kubernetes_metrics_5m",
      "kubernetes_metrics_15m",
      "kubernetes_metrics_1h",
      "kubernetes_metrics_6h",
      "kubernetes_metrics_1d",
    ];
    for (const view of views) {
      await this.dropViewIfExists(client, database, view);
    }

    // ── Step 2: Recreate 1m view with labels ────────────────────────────────
    this.log("Recreating kubernetes_metrics_1m with labels...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(one_minute)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id, one_minute)
        TTL one_minute + INTERVAL 2 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS one_minute,
          cluster_id, resource_type, resource_name, namespace, metric_name, labels,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY one_minute, cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 3: Recreate 5m view with labels ────────────────────────────────
    this.log("Recreating kubernetes_metrics_5m with labels...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (cluster_id, resource_type, metric_name, labels, resource_name, namespace, organization_id, workspace_id, tenant_id, five_minutes)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          cluster_id, resource_type, resource_name, namespace, metric_name, labels,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY five_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 4: Recreate 15m view with labels ───────────────────────────────
    this.log("Recreating kubernetes_metrics_15m with labels...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (cluster_id, resource_type, metric_name, labels, resource_name, namespace, organization_id, workspace_id, tenant_id, fifteen_minutes)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          cluster_id, resource_type, resource_name, namespace, metric_name, labels,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY fifteen_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 5: Recreate 1h view with labels ────────────────────────────────
    this.log("Recreating kubernetes_metrics_1h with labels...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (cluster_id, resource_type, metric_name, labels, resource_name, namespace, organization_id, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          cluster_id, resource_type, resource_name, namespace, metric_name, labels,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY hour, cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 6: Recreate 6h view with labels ────────────────────────────────
    this.log("Recreating kubernetes_metrics_6h with labels...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_6h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (cluster_id, resource_type, metric_name, labels, resource_name, namespace, organization_id, workspace_id, tenant_id, six_hours)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          cluster_id, resource_type, resource_name, namespace, metric_name, labels,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY six_hours, cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 7: Recreate 1d view with labels ────────────────────────────────
    this.log("Recreating kubernetes_metrics_1d with labels...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (cluster_id, resource_type, metric_name, labels, resource_name, namespace, organization_id, workspace_id, tenant_id, day)
        AS SELECT
          toDate(timestamp) AS day,
          cluster_id, resource_type, resource_name, namespace, metric_name, labels,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY day, cluster_id, resource_type, resource_name, namespace, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("All 6 kubernetes_metrics MVs recreated with labels column.");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting labels addition — recreating MVs without labels...");

    const views = [
      "kubernetes_metrics_1m",
      "kubernetes_metrics_5m",
      "kubernetes_metrics_15m",
      "kubernetes_metrics_1h",
      "kubernetes_metrics_6h",
      "kubernetes_metrics_1d",
    ];
    for (const view of views) {
      await this.dropViewIfExists(client, database, view);
    }

    // Recreate without labels (matching migration 1711000000025 schema)
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(one_minute)
        ORDER BY (cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id, one_minute)
        TTL one_minute + INTERVAL 2 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS one_minute,
          cluster_id, resource_type, resource_name, namespace, metric_name,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY one_minute, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, five_minutes)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          cluster_id, resource_type, resource_name, namespace, metric_name,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY five_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, fifteen_minutes)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          cluster_id, resource_type, resource_name, namespace, metric_name,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY fifteen_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          cluster_id, resource_type, resource_name, namespace, metric_name,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY hour, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_6h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, six_hours)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          cluster_id, resource_type, resource_name, namespace, metric_name,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY six_hours, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (cluster_id, resource_type, metric_name, resource_name, namespace, organization_id, workspace_id, tenant_id, day)
        AS SELECT
          toDate(timestamp) AS day,
          cluster_id, resource_type, resource_name, namespace, metric_name,
          organization_id, workspace_id, tenant_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY day, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("MVs reverted to schema without labels.");
  }
}
