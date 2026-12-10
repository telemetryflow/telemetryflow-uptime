import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";
import { ROLLUP_TTL_DAYS } from "@/modules/monitoring/database/shared/clickhouseRetention";

/**
 * DB CockroachDB Monitoring — Re-engine metrics rollups to AggregatingMergeTree.
 *
 * FIX #12 (same bug as db_clickhouse): the original rollups (…012) used
 * SummingMergeTree with plain avg/min/max Float64 columns, so merges computed
 * sum-of-averages / sum-of-mins / sum-of-maxes (meaningless, unbounded), and the
 * _1m/_1d ORDER BY omitted workspace_id (present in the MV GROUP BY) so rows
 * never collapsed. Drops+recreates the 3 rollup tables + MVs as
 * AggregatingMergeTree with AggregateFunction(avg/min/max/count) state columns
 * (-State in the MVs, -Merge on read); ORDER BY now covers every GROUP BY
 * dimension (incl. node_id + workspace_id). TTL via CLICKHOUSE_ROLLUP_TTL_DAYS.
 */
export class ReengineDbCockroachdbMetricsRollupsAgg17240080000014 extends BaseClickHouseMigration {
  name = "ReengineDbCockroachdbMetricsRollupsAgg17240080000014";
  moduleName = "monitoring-db-cockroachdb";

  private readonly rollups = [
    { suffix: "1m", bucket: "toStartOfMinute" },
    { suffix: "1h", bucket: "toStartOfHour" },
    { suffix: "1d", bucket: "toStartOfDay" },
  ];

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Re-engining db_cockroachdb_metrics rollups to AggregatingMergeTree...");

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_cockroachdb_metrics_${suffix}`;
      const mv = `${database}.mv_db_cockroachdb_metrics_${suffix}`;

      await client.command({ query: `DROP VIEW IF EXISTS ${mv}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${table}` });

      await client.command({
        query: `
          CREATE TABLE IF NOT EXISTS ${table} (
            timestamp       DateTime,
            organization_id String,
            workspace_id    String,
            instance_id     String,
            node_id         String,
            metric_name     LowCardinality(String),
            avg_value       AggregateFunction(avg, Float64),
            min_value       AggregateFunction(min, Float64),
            max_value       AggregateFunction(max, Float64),
            count           AggregateFunction(count)
          )
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(timestamp)
          ORDER BY (organization_id, instance_id, node_id, workspace_id, metric_name, timestamp)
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
            node_id,
            metric_name,
            avgState(metric_value)     AS avg_value,
            minState(metric_value)     AS min_value,
            maxState(metric_value)     AS max_value,
            countState()               AS count
          FROM ${database}.db_cockroachdb_metrics
          GROUP BY timestamp, organization_id, workspace_id, instance_id, node_id, metric_name
        `,
      });
    }

    this.log("db_cockroachdb_metrics rollups re-engined to AggregatingMergeTree");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting db_cockroachdb_metrics rollups to SummingMergeTree...");

    const ttlBySuffix: Record<string, number> = { "1m": 7, "1h": 30, "1d": 365 };

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_cockroachdb_metrics_${suffix}`;
      const mv = `${database}.mv_db_cockroachdb_metrics_${suffix}`;

      await client.command({ query: `DROP VIEW IF EXISTS ${mv}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${table}` });

      await client.command({
        query: `
          CREATE TABLE IF NOT EXISTS ${table} (
            timestamp       DateTime,
            organization_id String,
            workspace_id    String,
            instance_id     String,
            node_id         String,
            metric_name     LowCardinality(String),
            avg_value       Float64,
            min_value       Float64,
            max_value       Float64,
            count           UInt64
          )
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(timestamp)
          ORDER BY (organization_id, instance_id, node_id, metric_name, timestamp)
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
            node_id,
            metric_name,
            avg(metric_value)          AS avg_value,
            min(metric_value)          AS min_value,
            max(metric_value)          AS max_value,
            count()                    AS count
          FROM ${database}.db_cockroachdb_metrics
          GROUP BY timestamp, organization_id, workspace_id, instance_id, node_id, metric_name
        `,
      });
    }

    this.log("db_cockroachdb_metrics rollups reverted to SummingMergeTree");
  }
}
