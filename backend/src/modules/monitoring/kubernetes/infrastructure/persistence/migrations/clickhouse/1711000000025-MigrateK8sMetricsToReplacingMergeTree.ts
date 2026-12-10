import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Migrate kubernetes_metrics to ReplacingMergeTree
 *
 * Changes:
 * 1. Adds `ingestion_source` LowCardinality(String) — identifies the data source
 *    (e.g. 'sync_agent', 'otlp', 'prometheus'). Enables dedup audit and source filtering.
 * 2. Adds `ingestion_time` DateTime64(3) — version column for ReplacingMergeTree.
 *    When two rows share the same ORDER BY key, the row with the latest ingestion_time wins.
 * 3. Extends ORDER BY to include `metric_name` — required for per-metric dedup correctness.
 * 4. Migrates engine from MergeTree → ReplacingMergeTree(ingestion_time).
 *
 * Table swap strategy (ClickHouse does not support ALTER TABLE ... ENGINE):
 *   a. Drop all 6 dependent MVs (they reference the source table)
 *   b. Rename existing table → kubernetes_metrics_old
 *   c. Create new table with updated schema
 *   d. Copy data from old table
 *   e. Drop old table
 *   f. Recreate all 6 MVs against new table
 *
 * NOTE: Existing MV aggregate state data is NOT migrated — MVs will rebuild from new inserts.
 * Historical data in the raw table IS preserved via INSERT SELECT in step (d).
 */
export class MigrateK8sMetricsToReplacingMergeTree1711000000025 extends BaseClickHouseMigration {
  name = "MigrateK8sMetricsToReplacingMergeTree1711000000025";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Migrating kubernetes_metrics → ReplacingMergeTree...");

    // ── Step 1: Drop all dependent materialized views ─────────────────────────
    this.log("Dropping dependent materialized views...");
    for (const view of ["kubernetes_metrics_1m", "kubernetes_metrics_5m", "kubernetes_metrics_15m", "kubernetes_metrics_1h", "kubernetes_metrics_6h", "kubernetes_metrics_1d"]) {
      await this.dropViewIfExists(client, database, view);
    }

    // ── Step 2: Rename existing table ─────────────────────────────────────────
    const oldExists = await this.tableExists(client, database, "kubernetes_metrics");
    if (oldExists) {
      this.log("Renaming kubernetes_metrics → kubernetes_metrics_old...");
      await client.command({
        query: `RENAME TABLE ${database}.kubernetes_metrics TO ${database}.kubernetes_metrics_old`,
      });
    }

    // ── Step 3: Create new table with ReplacingMergeTree ──────────────────────
    this.log("Creating new kubernetes_metrics table with ReplacingMergeTree...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.kubernetes_metrics (
          timestamp        DateTime64(3),
          cluster_id       UUID,
          resource_type    LowCardinality(String),
          resource_name    String,
          namespace        String,
          metric_name      LowCardinality(String),
          value            Float64,
          labels           Map(String, String),
          organization_id  String,
          workspace_id     String DEFAULT '',
          tenant_id        String DEFAULT '',
          ingestion_source LowCardinality(String) DEFAULT 'sync_agent',
          ingestion_time   DateTime64(3) DEFAULT now64(3)
        ) ENGINE = ReplacingMergeTree(ingestion_time)
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (cluster_id, resource_type, resource_name, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // ── Step 4: Copy historical data ──────────────────────────────────────────
    const backupExists = await this.tableExists(client, database, "kubernetes_metrics_old");
    if (backupExists) {
      this.log("Copying historical data from kubernetes_metrics_old...");
      await client.command({
        query: `
          INSERT INTO ${database}.kubernetes_metrics
            (timestamp, cluster_id, resource_type, resource_name, namespace, metric_name,
             value, labels, organization_id, workspace_id, tenant_id,
             ingestion_source, ingestion_time)
          SELECT
            timestamp, cluster_id, resource_type, resource_name, namespace, metric_name,
            value, labels, organization_id, workspace_id, tenant_id,
            'sync_agent' AS ingestion_source,
            timestamp    AS ingestion_time
          FROM ${database}.kubernetes_metrics_old
        `,
      });
      this.log("Historical data copied. Dropping kubernetes_metrics_old...");
      await this.dropTableIfExists(client, database, "kubernetes_metrics_old");
    }

    // ── Step 5: Recreate 1m view ──────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_1m...");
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
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY one_minute, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 6: Recreate 5m view ──────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_5m...");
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
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY five_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 7: Recreate 15m view ─────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_15m...");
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
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY fifteen_minutes, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 8: Recreate 1h view ──────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_1h...");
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
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY hour, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 9: Recreate 6h view ──────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_6h...");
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
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY six_hours, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    // ── Step 10: Recreate 1d view ─────────────────────────────────────────────
    this.log("Recreating kubernetes_metrics_1d...");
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
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState()    AS count
        FROM ${database}.kubernetes_metrics
        GROUP BY day, cluster_id, resource_type, resource_name, namespace, metric_name, organization_id, workspace_id, tenant_id
      `,
    });

    this.log("kubernetes_metrics migration to ReplacingMergeTree complete.");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting kubernetes_metrics migration...");

    // Drop MVs
    for (const view of ["kubernetes_metrics_1m", "kubernetes_metrics_5m", "kubernetes_metrics_15m", "kubernetes_metrics_1h", "kubernetes_metrics_6h", "kubernetes_metrics_1d"]) {
      await this.dropViewIfExists(client, database, view);
    }

    // Rename current table → old
    const exists = await this.tableExists(client, database, "kubernetes_metrics");
    if (exists) {
      await client.command({
        query: `RENAME TABLE ${database}.kubernetes_metrics TO ${database}.kubernetes_metrics_replacing_bak`,
      });
    }

    // Restore original MergeTree schema
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.kubernetes_metrics (
          timestamp       DateTime64(3),
          cluster_id      UUID,
          resource_type   LowCardinality(String),
          resource_name   String,
          namespace       String,
          metric_name     LowCardinality(String),
          value           Float64,
          labels          Map(String, String),
          organization_id String,
          workspace_id    String DEFAULT '',
          tenant_id       String DEFAULT ''
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (cluster_id, resource_type, resource_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });

    this.log("kubernetes_metrics reverted to MergeTree. NOTE: new columns ingestion_source/ingestion_time data lost.");
  }
}