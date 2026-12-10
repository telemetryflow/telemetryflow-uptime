import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Create Materialized Views for PostgreSQL metrics rollup:
 *   raw -> 1m target (SummingMergeTree, avg)
 *   raw -> 1h target (AggregatingMergeTree, avg/min/max/p95/count)
 *   raw -> 1d target (AggregatingMergeTree, avg/min/max/p95/count)
 */
export class CreateDbPostgresqlMetricsMVs1724001000013 extends BaseClickHouseMigration {
  name = 'CreateDbPostgresqlMetricsMVs1724001000013';
  moduleName = 'monitoring-db-monitoring';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // -------------------------------------------------------------------------
    // 1-minute rollup target + MV
    // -------------------------------------------------------------------------
    this.log('Creating db_postgresql_metrics_1m_target table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_postgresql_metrics_1m_target (
          timestamp         DateTime64(3),
          instance_id       UUID,
          instance_host     String,
          dbname            LowCardinality(String),
          metric_name       LowCardinality(String),
          value             Float64,
          labels            Map(String, String),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT ''
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, metric_name, dbname, labels, organization_id, workspace_id, tenant_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log('Creating db_postgresql_metrics_1m materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_postgresql_metrics_1m
        TO ${database}.db_postgresql_metrics_1m_target
        AS SELECT
          toStartOfMinute(timestamp) AS timestamp,
          instance_id,
          any(instance_host) AS instance_host,
          dbname,
          metric_name,
          avg(value) AS value,
          labels,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_postgresql_metrics
        GROUP BY timestamp, instance_id, dbname, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    // -------------------------------------------------------------------------
    // 1-hour rollup target + MV (AggregatingMergeTree for statistical aggregates)
    // -------------------------------------------------------------------------
    this.log('Creating db_postgresql_metrics_1h_target table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_postgresql_metrics_1h_target (
          timestamp         DateTime64(3),
          instance_id       UUID,
          instance_host     String,
          dbname            LowCardinality(String),
          metric_name       LowCardinality(String),
          avg_value         AggregateFunction(avg, Float64),
          min_value         AggregateFunction(min, Float64),
          max_value         AggregateFunction(max, Float64),
          p95_value         AggregateFunction(quantile(0.95), Float64),
          count_value       AggregateFunction(count, Float64),
          labels            Map(String, String),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT ''
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        -- ORDER BY must contain every GROUP BY dimension of the MV below
        -- (dbname, labels, org/workspace/tenant); otherwise AggregatingMergeTree
        -- collapses rows that differ only on those dims and keeps arbitrary
        -- values -> silently wrong per-db/per-tenant rollups (ClickHouse 26.x
        -- rejects this outright). Mirrors the 1m and 1d sort keys.
        ORDER BY (instance_id, metric_name, dbname, labels, organization_id, workspace_id, tenant_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 365 DAY
        -- instance_host is an any() pick, functionally dependent on instance_id,
        -- so it is intentionally outside the sort key.
        SETTINGS index_granularity = 8192, allow_dimensions_outside_sorting_key = 1
      `,
    });

    this.log('Creating db_postgresql_metrics_1h materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_postgresql_metrics_1h
        TO ${database}.db_postgresql_metrics_1h_target
        AS SELECT
          toStartOfHour(timestamp) AS timestamp,
          instance_id,
          any(instance_host) AS instance_host,
          dbname,
          metric_name,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          quantileState(0.95)(value) AS p95_value,
          countState(value) AS count_value,
          labels,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_postgresql_metrics
        GROUP BY timestamp, instance_id, dbname, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    // -------------------------------------------------------------------------
    // 1-day rollup target + MV (AggregatingMergeTree for statistical aggregates)
    // -------------------------------------------------------------------------
    this.log('Creating db_postgresql_metrics_1d_target table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_postgresql_metrics_1d_target (
          timestamp         DateTime64(3),
          instance_id       UUID,
          instance_host     String,
          dbname            LowCardinality(String),
          metric_name       LowCardinality(String),
          avg_value         AggregateFunction(avg, Float64),
          min_value         AggregateFunction(min, Float64),
          max_value         AggregateFunction(max, Float64),
          p95_value         AggregateFunction(quantile(0.95), Float64),
          count_value       AggregateFunction(count, Float64),
          labels            Map(String, String),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT ''
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, metric_name, dbname, labels, organization_id, workspace_id, tenant_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 730 DAY
        -- instance_host is an any() pick, functionally dependent on instance_id,
        -- so it is intentionally outside the sort key (see 1h target above).
        SETTINGS index_granularity = 8192, allow_dimensions_outside_sorting_key = 1
      `,
    });

    this.log('Creating db_postgresql_metrics_1d materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_postgresql_metrics_1d
        TO ${database}.db_postgresql_metrics_1d_target
        AS SELECT
          toStartOfDay(timestamp) AS timestamp,
          instance_id,
          any(instance_host) AS instance_host,
          dbname,
          metric_name,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          quantileState(0.95)(value) AS p95_value,
          countState(value) AS count_value,
          labels,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_postgresql_metrics
        GROUP BY timestamp, instance_id, dbname, metric_name, labels, organization_id, workspace_id, tenant_id
      `,
    });

    this.log('All PostgreSQL metrics MVs created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_postgresql_metrics_1d` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_postgresql_metrics_1d_target` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_postgresql_metrics_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_postgresql_metrics_1h_target` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_postgresql_metrics_1m` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_postgresql_metrics_1m_target` });
  }
}
