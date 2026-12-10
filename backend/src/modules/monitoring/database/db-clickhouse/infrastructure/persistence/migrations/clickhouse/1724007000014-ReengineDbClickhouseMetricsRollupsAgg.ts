import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";
import { ROLLUP_TTL_DAYS } from "@/modules/monitoring/database/shared/clickhouseRetention";

/**
 * DB ClickHouse Monitoring — Re-engine metrics rollups to AggregatingMergeTree
 *
 * FIX #12: the original rollups (1724007000012) used SummingMergeTree with plain
 * avg_value/min_value/max_value Float64 columns. SummingMergeTree SUMS every
 * non-key numeric on merge, so it produced sum-of-averages / sum-of-mins /
 * sum-of-maxes (meaningless, unbounded growth), and the _1m/_1d ORDER BY omitted
 * workspace_id/cluster_name (present in the MV GROUP BY) so rows never collapsed.
 *
 * This migration drops and recreates the three rollup target tables + MVs using
 * AggregatingMergeTree with AggregateFunction state columns (avg/min/max/count)
 * populated via -State in the MVs; reads use the matching -Merge accessors.
 * ORDER BY now includes every GROUP BY dimension so partial states collapse to
 * one row per (series, bucket).
 *
 * TTL is env-driven via CLICKHOUSE_ROLLUP_TTL_DAYS (default 7). With S3 as the
 * source-of-truth storage (local disk is only metadata + cache), capacity is no
 * longer the constraint, so the steady-state retention is 7 days rather than the
 * earlier disk-full 2-day stopgap. Set the env higher (e.g. 30/90/365) for
 * longer-history deployments; see the apply-time caveat on ROLLUP_TTL_DAYS.
 *
 * Engine cannot be ALTERed, hence drop+recreate. Any pre-existing rollup data is
 * discarded (it was corrupt); the MVs repopulate from the raw table going forward.
 */
export class ReengineDbClickhouseMetricsRollupsAgg1724007000014 extends BaseClickHouseMigration {
  name = "ReengineDbClickhouseMetricsRollupsAgg1724007000014";
  moduleName = "monitoring-db-clickhouse";

  private readonly rollups = [
    { suffix: "1m", bucket: "toStartOfMinute" },
    { suffix: "1h", bucket: "toStartOfHour" },
    { suffix: "1d", bucket: "toStartOfDay" },
  ];

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Re-engining db_clickhouse_metrics rollups to AggregatingMergeTree...");

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_clickhouse_metrics_${suffix}`;
      const mv = `${database}.mv_db_clickhouse_metrics_${suffix}`;

      await client.command({ query: `DROP VIEW IF EXISTS ${mv}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${table}` });

      await client.command({
        query: `
          CREATE TABLE IF NOT EXISTS ${table} (
            timestamp       DateTime,
            organization_id String,
            workspace_id    String,
            instance_id     String,
            cluster_name    String,
            metric_name     LowCardinality(String),
            avg_value       AggregateFunction(avg, Float64),
            min_value       AggregateFunction(min, Float64),
            max_value       AggregateFunction(max, Float64),
            count           AggregateFunction(count)
          )
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(timestamp)
          ORDER BY (organization_id, instance_id, metric_name, workspace_id, cluster_name, timestamp)
          TTL timestamp + INTERVAL ${ROLLUP_TTL_DAYS} DAY
          SETTINGS index_granularity = 8192
        `,
      });

      await client.command({
        query: `
          CREATE MATERIALIZED VIEW IF NOT EXISTS ${mv}
          TO ${table} AS
          SELECT
            ${bucket}(timestamp)       AS timestamp,
            organization_id,
            workspace_id,
            instance_id,
            cluster_name,
            metric_name,
            avgState(metric_value)     AS avg_value,
            minState(metric_value)     AS min_value,
            maxState(metric_value)     AS max_value,
            countState()               AS count
          FROM ${database}.db_clickhouse_metrics
          GROUP BY timestamp, organization_id, workspace_id, instance_id, cluster_name, metric_name
        `,
      });
    }

    this.log("db_clickhouse_metrics rollups re-engined to AggregatingMergeTree");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting db_clickhouse_metrics rollups to SummingMergeTree...");

    const ttlBySuffix: Record<string, number> = { "1m": 30, "1h": 90, "1d": 365 };

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_clickhouse_metrics_${suffix}`;
      const mv = `${database}.mv_db_clickhouse_metrics_${suffix}`;

      await client.command({ query: `DROP VIEW IF EXISTS ${mv}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${table}` });

      await client.command({
        query: `
          CREATE TABLE IF NOT EXISTS ${table} (
            timestamp       DateTime,
            organization_id String,
            workspace_id    String,
            instance_id     String,
            cluster_name    String,
            metric_name     LowCardinality(String),
            avg_value       Float64,
            min_value       Float64,
            max_value       Float64,
            count           UInt64
          )
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(timestamp)
          ORDER BY (organization_id, instance_id, metric_name, timestamp)
          TTL timestamp + INTERVAL ${ttlBySuffix[suffix]} DAY
          SETTINGS index_granularity = 8192
        `,
      });

      await client.command({
        query: `
          CREATE MATERIALIZED VIEW IF NOT EXISTS ${mv}
          TO ${table} AS
          SELECT
            ${bucket}(timestamp)       AS timestamp,
            organization_id,
            workspace_id,
            instance_id,
            cluster_name,
            metric_name,
            avg(metric_value)          AS avg_value,
            min(metric_value)          AS min_value,
            max(metric_value)          AS max_value,
            count()                    AS count
          FROM ${database}.db_clickhouse_metrics
          GROUP BY timestamp, organization_id, workspace_id, instance_id, cluster_name, metric_name
        `,
      });
    }

    this.log("db_clickhouse_metrics rollups reverted to SummingMergeTree");
  }
}
