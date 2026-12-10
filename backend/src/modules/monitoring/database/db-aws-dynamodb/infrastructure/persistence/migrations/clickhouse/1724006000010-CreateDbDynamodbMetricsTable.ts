import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbDynamodbMetricsTable1724006000010 extends BaseClickHouseMigration {
  name = 'CreateDbDynamodbMetricsTable1724006000010';
  moduleName = 'monitoring-db-aws-dynamodb';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_dynamodb_metrics table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_dynamodb_metrics (
          timestamp         DateTime64(3),
          tenant_id         LowCardinality(String) DEFAULT '',
          organization_id   LowCardinality(String) DEFAULT '',
          workspace_id      LowCardinality(String) DEFAULT '',
          instance_id       UUID,
          region            LowCardinality(String),
          table_name        LowCardinality(String),
          index_name        LowCardinality(String) DEFAULT '',
          metric_name       LowCardinality(String),
          metric_value      Float64,
          metric_stat       LowCardinality(String) DEFAULT 'sum',
          dimensions        Map(String, String),
          collected_at      DateTime64(3),
          inserted_at       DateTime64(3) DEFAULT now64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(collected_at)
        ORDER BY (tenant_id, table_name, metric_name, collected_at)
        TTL toDateTime(collected_at) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_ddb_metrics_ts', column: 'timestamp', type: 'minmax' },
      { name: 'idx_ddb_metrics_instance', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_ddb_metrics_table', column: 'table_name', type: 'set(256)' },
      { name: 'idx_ddb_metrics_region', column: 'region', type: 'set(32)' },
      { name: 'idx_ddb_metrics_name', column: 'metric_name', type: 'set(128)' },
      { name: 'idx_ddb_metrics_org', column: 'organization_id', type: 'bloom_filter' },
      { name: 'idx_ddb_metrics_index', column: 'index_name', type: 'set(64)' },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_dynamodb_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }
    this.log('db_dynamodb_metrics table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_dynamodb_metrics` });
  }
}
