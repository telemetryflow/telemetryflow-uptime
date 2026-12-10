import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbDynamodbTableMetadataTable1724006000014 extends BaseClickHouseMigration {
  name = 'CreateDbDynamodbTableMetadataTable1724006000014';
  moduleName = 'monitoring-db-aws-dynamodb';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_dynamodb_table_metadata table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_dynamodb_table_metadata (
          snapshot_id      UUID,
          timestamp        DateTime64(3),
          tenant_id        LowCardinality(String) DEFAULT '',
          organization_id  LowCardinality(String) DEFAULT '',
          workspace_id     LowCardinality(String) DEFAULT '',
          instance_id      UUID,
          region           LowCardinality(String),
          table_name       LowCardinality(String),
          table_arn        String DEFAULT '',
          table_status     LowCardinality(String) DEFAULT '',
          billing_mode     LowCardinality(String) DEFAULT '',
          table_class      LowCardinality(String) DEFAULT '',
          item_count       UInt64 DEFAULT 0,
          size_bytes       UInt64 DEFAULT 0,
          key_schema       String DEFAULT '{}',
          attribute_definitions String DEFAULT '[]',
          gsi_config       String DEFAULT '[]',
          lsi_config       String DEFAULT '[]',
          replica_regions  String DEFAULT '[]',
          auto_scaling_config String DEFAULT '{}',
          stream_enabled   UInt8 DEFAULT 0,
          stream_arn       String DEFAULT '',
          stream_view_type LowCardinality(String) DEFAULT '',
          sse_enabled      UInt8 DEFAULT 0,
          point_in_time_recovery UInt8 DEFAULT 0,
          ttl_enabled      UInt8 DEFAULT 0,
          ttl_attribute    String DEFAULT '',
          tags             String DEFAULT '{}',
          version          UInt64 DEFAULT 1
        )
        ENGINE = ReplacingMergeTree(version)
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (tenant_id, region, table_name)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_ddb_meta_ts', column: 'timestamp', type: 'minmax' },
      { name: 'idx_ddb_meta_org', column: 'organization_id', type: 'bloom_filter' },
      { name: 'idx_ddb_meta_instance', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_ddb_meta_region', column: 'region', type: 'set(32)' },
      { name: 'idx_ddb_meta_table', column: 'table_name', type: 'set(256)' },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_dynamodb_table_metadata ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }
    this.log('db_dynamodb_table_metadata table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_dynamodb_table_metadata` });
  }
}
