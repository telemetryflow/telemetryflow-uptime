import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbDynamodbMetrics1dMV1724006000013 extends BaseClickHouseMigration {
  name = 'CreateDbDynamodbMetrics1dMV1724006000013';
  moduleName = 'monitoring-db-aws-dynamodb';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_dynamodb_metrics_1d materialized view...');

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_dynamodb_metrics_1d (
          window_start     DateTime64(3),
          tenant_id        LowCardinality(String) DEFAULT '',
          organization_id  LowCardinality(String) DEFAULT '',
          workspace_id     LowCardinality(String) DEFAULT '',
          instance_id      UUID,
          region           LowCardinality(String),
          table_name       LowCardinality(String),
          index_name       LowCardinality(String) DEFAULT '',
          metric_name      LowCardinality(String),
          sum_state        AggregateFunction(sum, Float64),
          count_state      AggregateFunction(count, Float64),
          min_state        AggregateFunction(min, Float64),
          max_state        AggregateFunction(max, Float64),
          p50_state        AggregateFunction(quantile(0.5), Float64),
          p90_state        AggregateFunction(quantile(0.9), Float64),
          p99_state        AggregateFunction(quantile(0.99), Float64)
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(window_start)
        -- Every GROUP BY dimension of the MV below must be in the sort key, or
        -- AggregatingMergeTree collapses rows that differ only on those dims
        -- (region, instance, index, org, workspace) to arbitrary values
        -- (ClickHouse 26.x rejects this for tables with AggregateFunction cols).
        ORDER BY (tenant_id, organization_id, workspace_id, instance_id, region, table_name, index_name, metric_name, window_start)
        TTL toDateTime(window_start) + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_dynamodb_metrics_1d_mv
        TO ${database}.db_dynamodb_metrics_1d
        AS
          SELECT
            toStartOfDay(collected_at)                                              AS window_start,
            tenant_id,
            organization_id,
            workspace_id,
            instance_id,
            region,
            table_name,
            index_name,
            metric_name,
            sumState(metric_value)        AS sum_state,
            countState(metric_value)      AS count_state,
            minState(metric_value)        AS min_state,
            maxState(metric_value)        AS max_state,
            quantileState(0.5)(metric_value)  AS p50_state,
            quantileState(0.9)(metric_value)  AS p90_state,
            quantileState(0.99)(metric_value) AS p99_state
          FROM ${database}.db_dynamodb_metrics
          GROUP BY window_start, tenant_id, organization_id, workspace_id,
                   instance_id, region, table_name, index_name, metric_name
      `,
    });

    this.log('db_dynamodb_metrics_1d materialized view created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_dynamodb_metrics_1d_mv` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_dynamodb_metrics_1d` });
  }
}
