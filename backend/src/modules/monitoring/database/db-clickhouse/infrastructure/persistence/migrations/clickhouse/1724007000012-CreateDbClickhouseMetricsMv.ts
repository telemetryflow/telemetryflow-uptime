import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";
import { ROLLUP_TTL_DAYS } from "@/modules/monitoring/database/shared/clickhouseRetention";

/**
 * DB ClickHouse Monitoring — Metrics Rollup Materialized Views (1m/1h/1d).
 *
 * Rollups are AggregatingMergeTree with AggregateFunction(avg/min/max/count)
 * state columns, fed by `-State` combinators in the MVs (`-Merge` on read).
 * SummingMergeTree + plain avg/min/max Float64 (the original shape) is WRONG for
 * averages — it sums per-bucket averages/mins/maxes on merge — and the later
 * re-engine migration (…014 ReengineDbClickhouseMetricsRollupsAgg, "FIX #12")
 * converts them. This migration now creates the corrected Aggregating schema
 * directly so it is internally consistent and idempotent: it drops+recreates the
 * rollup target (these are derived tables, and …014 drops them too, so there is
 * no extra data-loss risk) and the `-State` MV attaches to the AggregateFunction
 * columns instead of raising CANNOT_CONVERT_TYPE
 * (Float64 → AggregateFunction(avg, Float64)). ORDER BY covers every GROUP BY
 * dimension (incl. workspace_id, cluster_name) so rows collapse. TTL via
 * CLICKHOUSE_ROLLUP_TTL_DAYS. Raw source column is `metric_value`; count state
 * column is `count`.
 */
export class CreateDbClickhouseMetricsMv1724007000012 extends BaseClickHouseMigration {
  name = "CreateDbClickhouseMetricsMv1724007000012";
  moduleName = "monitoring-db-clickhouse";

  private readonly rollups = [
    { suffix: "1m", bucket: "toStartOfMinute" },
    { suffix: "1h", bucket: "toStartOfHour" },
    { suffix: "1d", bucket: "toStartOfDay" },
  ];

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_clickhouse_metrics rollups (AggregatingMergeTree)...");

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_clickhouse_metrics_${suffix}`;
      const mv = `${database}.mv_db_clickhouse_metrics_${suffix}`;

      // Drop first so a pre-existing rollup of the WRONG engine (old
      // SummingMergeTree + Float64 shape) is replaced cleanly — the MV's
      // `-State` output can only attach to AggregateFunction columns, and these
      // are derived rollups (the …014 re-engine drops them too).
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

    this.log("db_clickhouse_metrics rollups created (AggregatingMergeTree)");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_clickhouse_metrics rollup tables and MVs...");

    for (const { suffix } of [...this.rollups].reverse()) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.mv_db_clickhouse_metrics_${suffix}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_clickhouse_metrics_${suffix}` });
    }

    this.log("db_clickhouse_metrics rollup tables and MVs dropped");
  }
}
