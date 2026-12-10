import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Migrate prometheus_metrics to ReplacingMergeTree
 *
 * Changes:
 * 1. Adds `ingestion_source` LowCardinality(String) — identifies which Prometheus instance
 *    or TFO component sent the metric (e.g. 'prometheus_remote_write', 'tfo_agent').
 * 2. Adds `ingestion_time` DateTime64(3) — version column for ReplacingMergeTree.
 * 3. Adds `labels_hash` UInt64 MATERIALIZED — cityHash64 of sorted label keys.
 *    Map(String,String) cannot be used in ORDER BY, so we hash the labels map for dedup key.
 *    This is a MATERIALIZED column: computed on insert, stored, no app code change required.
 * 4. Updates ORDER BY from (metric_name, timestamp) to (metric_name, labels_hash, timestamp)
 *    for correct per-label-combination deduplication.
 * 5. Migrates engine from MergeTree → ReplacingMergeTree(ingestion_time).
 *
 * Table swap strategy (same as migration 025):
 *   a. Drop 3 dependent MVs
 *   b. Rename existing table → prometheus_metrics_old
 *   c. Create new table
 *   d. Copy data
 *   e. Drop old table
 *   f. Recreate 3 MVs
 */
export class MigratePrometheusMetricsToReplacingMergeTree1711000000026 extends BaseClickHouseMigration {
  name = "MigratePrometheusMetricsToReplacingMergeTree1711000000026";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Migrating prometheus_metrics → ReplacingMergeTree...");

    // ── Step 1: Drop dependent MVs ────────────────────────────────────────────
    this.log("Dropping dependent prometheus_metrics MVs...");
    for (const view of ["prometheus_metrics_1m", "prometheus_metrics_1h", "prometheus_metrics_1d"]) {
      await this.dropViewIfExists(client, database, view);
    }

    // ── Step 2: Rename existing table ─────────────────────────────────────────
    const oldExists = await this.tableExists(client, database, "prometheus_metrics");
    if (oldExists) {
      this.log("Renaming prometheus_metrics → prometheus_metrics_old...");
      await client.command({
        query: `RENAME TABLE ${database}.prometheus_metrics TO ${database}.prometheus_metrics_old`,
      });
    }

    // ── Step 3: Create new table ──────────────────────────────────────────────
    this.log("Creating new prometheus_metrics table with ReplacingMergeTree...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.prometheus_metrics (
          timestamp        DateTime64(3),
          metric_name      LowCardinality(String),
          labels           Map(String, String),
          value            Float64,
          organization_id  String DEFAULT '',
          workspace_id     String DEFAULT '',
          tenant_id        String DEFAULT '',
          ingestion_source LowCardinality(String) DEFAULT 'prometheus_remote_write',
          ingestion_time   DateTime64(3) DEFAULT now64(3),
          labels_hash      UInt64 MATERIALIZED cityHash64(arrayStringConcat(arraySort(mapKeys(labels)), ','))
        ) ENGINE = ReplacingMergeTree(ingestion_time)
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (metric_name, labels_hash, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // ── Step 4: Copy historical data ──────────────────────────────────────────
    const backupExists = await this.tableExists(client, database, "prometheus_metrics_old");
    if (backupExists) {
      this.log("Copying historical data from prometheus_metrics_old...");
      await client.command({
        query: `
          INSERT INTO ${database}.prometheus_metrics
            (timestamp, metric_name, labels, value,
             organization_id, workspace_id, tenant_id,
             ingestion_source, ingestion_time)
          SELECT
            timestamp, metric_name, labels, value,
            organization_id, workspace_id, tenant_id,
            'prometheus_remote_write' AS ingestion_source,
            timestamp                 AS ingestion_time
          FROM ${database}.prometheus_metrics_old
        `,
      });
      this.log("Historical data copied. Dropping prometheus_metrics_old...");
      await this.dropTableIfExists(client, database, "prometheus_metrics_old");
    }

    // ── Step 5: Recreate 1m MV ────────────────────────────────────────────────
    this.log("Recreating prometheus_metrics_1m...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(one_minute)
        ORDER BY (metric_name, labels, organization_id, one_minute)
        TTL toDateTime(one_minute) + INTERVAL 7 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS one_minute,
          metric_name,
          labels,
          organization_id,
          avgState(value)  AS avg_value,
          minState(value)  AS min_value,
          maxState(value)  AS max_value,
          countState()     AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY one_minute, metric_name, labels, organization_id
      `,
    });

    // ── Step 6: Recreate 1h MV ────────────────────────────────────────────────
    this.log("Recreating prometheus_metrics_1h...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(hour)
        ORDER BY (metric_name, labels, organization_id, hour)
        TTL toDateTime(hour) + INTERVAL 30 DAY
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          metric_name,
          labels,
          organization_id,
          avgState(value)  AS avg_value,
          minState(value)  AS min_value,
          maxState(value)  AS max_value,
          countState()     AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY hour, metric_name, labels, organization_id
      `,
    });

    // ── Step 7: Recreate 1d MV ────────────────────────────────────────────────
    this.log("Recreating prometheus_metrics_1d...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(day)
        ORDER BY (metric_name, labels, organization_id, day)
        TTL toDateTime(day) + INTERVAL 90 DAY
        AS SELECT
          toStartOfDay(timestamp) AS day,
          metric_name,
          labels,
          organization_id,
          avgState(value)  AS avg_value,
          minState(value)  AS min_value,
          maxState(value)  AS max_value,
          countState()     AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY day, metric_name, labels, organization_id
      `,
    });

    this.log("prometheus_metrics migration to ReplacingMergeTree complete.");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting prometheus_metrics migration...");

    for (const view of ["prometheus_metrics_1m", "prometheus_metrics_1h", "prometheus_metrics_1d"]) {
      await this.dropViewIfExists(client, database, view);
    }

    const exists = await this.tableExists(client, database, "prometheus_metrics");
    if (exists) {
      await client.command({
        query: `RENAME TABLE ${database}.prometheus_metrics TO ${database}.prometheus_metrics_replacing_bak`,
      });
    }

    // Restore original MergeTree schema
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.prometheus_metrics (
          timestamp       DateTime64(3),
          metric_name     LowCardinality(String),
          labels          Map(String, String),
          value           Float64,
          organization_id String DEFAULT '',
          workspace_id    String DEFAULT '',
          tenant_id       String DEFAULT ''
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Recreate original MVs
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(one_minute)
        ORDER BY (metric_name, labels, organization_id, one_minute)
        TTL toDateTime(one_minute) + INTERVAL 7 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS one_minute,
          metric_name, labels, organization_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY one_minute, metric_name, labels, organization_id
      `,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(hour)
        ORDER BY (metric_name, labels, organization_id, hour)
        TTL toDateTime(hour) + INTERVAL 30 DAY
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          metric_name, labels, organization_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY hour, metric_name, labels, organization_id
      `,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(day)
        ORDER BY (metric_name, labels, organization_id, day)
        TTL toDateTime(day) + INTERVAL 90 DAY
        AS SELECT
          toStartOfDay(timestamp) AS day,
          metric_name, labels, organization_id,
          avgState(value) AS avg_value, minState(value) AS min_value,
          maxState(value) AS max_value, countState() AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY day, metric_name, labels, organization_id
      `,
    });

    this.log("prometheus_metrics reverted to MergeTree.");
  }
}