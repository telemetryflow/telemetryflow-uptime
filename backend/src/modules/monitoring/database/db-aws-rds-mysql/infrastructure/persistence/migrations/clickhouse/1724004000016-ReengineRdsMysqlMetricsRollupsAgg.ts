import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";
import { ROLLUP_TTL_DAYS } from "@/modules/monitoring/database/shared/clickhouseRetention";

/**
 * DB RDS-MySQL Monitoring — Re-engine metrics rollups to AggregatingMergeTree.
 *
 * FIX #12 (same bug as db_clickhouse): the original rollups (…014) used
 * SummingMergeTree with plain avg/min/max Float64 columns → sum-of-averages /
 * sum-of-mins / sum-of-maxes (meaningless, unbounded); _1m/_1d ORDER BY also
 * omitted db_instance_identifier (present in the MV GROUP BY) so rows never
 * collapsed. Drops+recreates the 3 rollup tables + MVs as AggregatingMergeTree
 * with AggregateFunction(avg/min/max/count) state columns (-State in the MVs,
 * -Merge on read); ORDER BY now covers every GROUP BY dimension. TTL via
 * CLICKHOUSE_ROLLUP_TTL_DAYS. Raw source column is `value`; count col is
 * `sample_count`.
 */
export class ReengineRdsMysqlMetricsRollupsAgg1724004000016 extends BaseClickHouseMigration {
  name = "ReengineRdsMysqlMetricsRollupsAgg1724004000016";
  moduleName = "monitoring-db-aws-rds-mysql";

  private readonly rollups = [
    { suffix: "1m", bucket: "toStartOfMinute" },
    { suffix: "1h", bucket: "toStartOfHour" },
    { suffix: "1d", bucket: "toStartOfDay" },
  ];

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Re-engining db_rds_mysql_metrics rollups to AggregatingMergeTree...");

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_rds_mysql_metrics_${suffix}`;
      const mv = `${database}.mv_db_rds_mysql_metrics_${suffix}`;

      await client.command({ query: `DROP VIEW IF EXISTS ${mv}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${table}` });

      await client.command({
        query: `
          CREATE TABLE IF NOT EXISTS ${table} (
            timestamp              DateTime,
            organization_id        String,
            instance_id            LowCardinality(String),
            db_instance_identifier LowCardinality(String),
            metric_name            LowCardinality(String),
            source                 LowCardinality(String),
            avg_value              AggregateFunction(avg, Float64),
            min_value              AggregateFunction(min, Float64),
            max_value              AggregateFunction(max, Float64),
            sample_count           AggregateFunction(count)
          )
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(timestamp)
          ORDER BY (organization_id, instance_id, metric_name, source, db_instance_identifier, timestamp)
          TTL timestamp + INTERVAL ${ROLLUP_TTL_DAYS} DAY
          SETTINGS index_granularity = 8192
        `,
      });

      await client.command({
        query: `
          CREATE MATERIALIZED VIEW IF NOT EXISTS ${mv}
          TO ${table} AS
          SELECT
            ${bucket}(timestamp) AS timestamp,
            organization_id, instance_id, db_instance_identifier, metric_name, source,
            avgState(value) AS avg_value,
            minState(value) AS min_value,
            maxState(value) AS max_value,
            countState()    AS sample_count
          FROM ${database}.db_rds_mysql_metrics
          GROUP BY timestamp, organization_id, instance_id, db_instance_identifier, metric_name, source
        `,
      });
    }

    this.log("db_rds_mysql_metrics rollups re-engined to AggregatingMergeTree");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting db_rds_mysql_metrics rollups to SummingMergeTree...");

    const ttlBySuffix: Record<string, number> = { "1m": 7, "1h": 30, "1d": 365 };

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_rds_mysql_metrics_${suffix}`;
      const mv = `${database}.mv_db_rds_mysql_metrics_${suffix}`;

      await client.command({ query: `DROP VIEW IF EXISTS ${mv}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${table}` });

      await client.command({
        query: `
          CREATE TABLE IF NOT EXISTS ${table} (
            timestamp              DateTime,
            organization_id        String,
            instance_id            LowCardinality(String),
            db_instance_identifier LowCardinality(String),
            metric_name            LowCardinality(String),
            source                 LowCardinality(String),
            avg_value              Float64,
            min_value              Float64,
            max_value              Float64,
            sample_count           UInt64
          )
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(timestamp)
          ORDER BY (organization_id, instance_id, metric_name, source, timestamp)
          TTL timestamp + INTERVAL ${ttlBySuffix[suffix]} DAY
          SETTINGS index_granularity = 8192
        `,
      });

      await client.command({
        query: `
          CREATE MATERIALIZED VIEW IF NOT EXISTS ${mv}
          TO ${table} AS
          SELECT
            ${bucket}(timestamp) AS timestamp,
            organization_id, instance_id, db_instance_identifier, metric_name, source,
            avg(value) AS avg_value, min(value) AS min_value, max(value) AS max_value,
            count() AS sample_count
          FROM ${database}.db_rds_mysql_metrics
          GROUP BY timestamp, organization_id, instance_id, db_instance_identifier, metric_name, source
        `,
      });
    }

    this.log("db_rds_mysql_metrics rollups reverted to SummingMergeTree");
  }
}
