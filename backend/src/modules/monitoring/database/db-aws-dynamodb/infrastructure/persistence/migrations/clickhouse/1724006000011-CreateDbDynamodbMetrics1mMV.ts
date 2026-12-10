import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbDynamodbMetrics1mMV1724006000011 extends BaseClickHouseMigration {
  name = 'CreateDbDynamodbMetrics1mMV1724006000011';
  moduleName = 'monitoring-db-aws-dynamodb';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_dynamodb_metrics_1m materialized view...');

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_dynamodb_metrics_1m (
          window_start     DateTime64(3),
          tenant_id        LowCardinality(String) DEFAULT '',
          organization_id  LowCardinality(String) DEFAULT '',
          workspace_id     LowCardinality(String) DEFAULT '',
          instance_id      UUID,
          region           LowCardinality(String),
          table_name       LowCardinality(String),
          index_name       LowCardinality(String) DEFAULT '',
          metric_name      LowCardinality(String),
          sum_value        Float64,
          count_value      UInt64,
          min_value        Float64,
          max_value        Float64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(window_start)
        ORDER BY (tenant_id, table_name, metric_name, window_start)
        TTL toDateTime(window_start) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_dynamodb_metrics_1m_mv
        TO ${database}.db_dynamodb_metrics_1m
        AS
          SELECT
            toStartOfMinute(collected_at)                                          AS window_start,
            tenant_id,
            organization_id,
            workspace_id,
            instance_id,
            region,
            table_name,
            index_name,
            metric_name,
            sum(metric_value)   AS sum_value,
            count(metric_value) AS count_value,
            min(metric_value)   AS min_value,
            max(metric_value)   AS max_value
          FROM ${database}.db_dynamodb_metrics
          GROUP BY window_start, tenant_id, organization_id, workspace_id,
                   instance_id, region, table_name, index_name, metric_name
      `,
    });

    this.log('db_dynamodb_metrics_1m materialized view created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_dynamodb_metrics_1m_mv` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_dynamodb_metrics_1m` });
  }
}
