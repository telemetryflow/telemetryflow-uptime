import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbDynamodbContributorInsightsTable1724006000015 extends BaseClickHouseMigration {
  name = 'CreateDbDynamodbContributorInsightsTable1724006000015';
  moduleName = 'monitoring-db-aws-dynamodb';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_dynamodb_contributor_insights table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_dynamodb_contributor_insights (
          timestamp        DateTime64(3),
          tenant_id        LowCardinality(String) DEFAULT '',
          organization_id  LowCardinality(String) DEFAULT '',
          workspace_id     LowCardinality(String) DEFAULT '',
          instance_id      UUID,
          table_name       LowCardinality(String),
          region           LowCardinality(String),
          insight_type     LowCardinality(String),
          partition_key    String DEFAULT '',
          sort_key         String DEFAULT '',
          request_count    UInt64 DEFAULT 0,
          percentage       Float64 DEFAULT 0,
          collected_at     DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(collected_at)
        ORDER BY (tenant_id, table_name, insight_type, collected_at)
        TTL toDateTime(collected_at) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_ddb_ci_ts', column: 'timestamp', type: 'minmax' },
      { name: 'idx_ddb_ci_org', column: 'organization_id', type: 'bloom_filter' },
      { name: 'idx_ddb_ci_table', column: 'table_name', type: 'set(256)' },
      { name: 'idx_ddb_ci_type', column: 'insight_type', type: 'set(16)' },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_dynamodb_contributor_insights ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }
    this.log('db_dynamodb_contributor_insights table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_dynamodb_contributor_insights` });
  }
}
