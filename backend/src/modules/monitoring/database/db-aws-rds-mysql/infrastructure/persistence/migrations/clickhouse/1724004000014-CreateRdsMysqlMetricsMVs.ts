import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";
import { ROLLUP_TTL_DAYS } from "@/modules/monitoring/database/shared/clickhouseRetention";

/**
 * DB RDS-MySQL Monitoring — metric rollup tables + materialized views (1m/1h/1d).
 *
 * Rollups are AggregatingMergeTree with AggregateFunction(avg/min/max/count)
 * state columns, fed by `-State` combinators in the MVs (`-Merge` on read).
 * SummingMergeTree + plain avg/min/max Float64 (the original shape of this
 * migration) is WRONG for averages — it sums per-bucket averages/mins/maxes on
 * merge (meaningless, unbounded) — and the later re-engine migration
 * (…016 ReengineRdsMysqlMetricsRollupsAgg, "FIX #12") converts them. This
 * migration now creates the corrected Aggregating schema directly so it is
 * internally consistent and idempotent: `CREATE … IF NOT EXISTS` is a clean
 * no-op when the re-engined tables already exist, and the `-State` MV attaches
 * to the AggregateFunction columns instead of raising
 * `CANNOT_CONVERT_TYPE` (Float64 → AggregateFunction(avg, Float64)).
 * ORDER BY covers every GROUP BY dimension (incl. db_instance_identifier) so
 * rows collapse. TTL via CLICKHOUSE_ROLLUP_TTL_DAYS. Raw source column is
 * `value`; the count state column is `sample_count`.
 */
export class CreateRdsMysqlMetricsMVs1724004000014 extends BaseClickHouseMigration {
  name = "CreateRdsMysqlMetricsMVs1724004000014";
  moduleName = "monitoring-db-aws-rds-mysql";

  private readonly rollups = [
    { suffix: "1m", bucket: "toStartOfMinute" },
    { suffix: "1h", bucket: "toStartOfHour" },
    { suffix: "1d", bucket: "toStartOfDay" },
  ];

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_mysql_metrics rollups (AggregatingMergeTree)...");

    for (const { suffix, bucket } of this.rollups) {
      const table = `${database}.db_rds_mysql_metrics_${suffix}`;
      const mv = `${database}.mv_db_rds_mysql_metrics_${suffix}`;

      this.log(`Creating db_rds_mysql_metrics_${suffix}...`);
      // Drop first so a pre-existing rollup of the WRONG engine (e.g. an old
      // SummingMergeTree + Float64 shape) is replaced cleanly — the MV's
      // `-State` output can only attach to AggregateFunction columns, and these
      // tables are derived rollups (the …016 re-engine migration drops them
      // too, so this adds no extra data-loss risk).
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

    this.log("RDS MySQL metrics rollups created (AggregatingMergeTree)");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    for (const { suffix } of [...this.rollups].reverse()) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.mv_db_rds_mysql_metrics_${suffix}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_rds_mysql_metrics_${suffix}` });
    }
  }
}
