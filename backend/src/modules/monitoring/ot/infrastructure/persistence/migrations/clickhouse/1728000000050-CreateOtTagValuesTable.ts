import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateOtTagValuesTable1728000000050 extends BaseClickHouseMigration {
  name = 'CreateOtTagValuesTable1728000000050';
  moduleName = 'monitoring-ot';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_ot_tag_values table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_ot_tag_values (
          timestamp DateTime64(3),
          organization_id String,
          workspace_id String DEFAULT '',
          device_id String,
          tag_id String,
          tag_name String,
          value Float64,
          quality LowCardinality(String) DEFAULT 'good',
          unit LowCardinality(String) DEFAULT ''
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, device_id, tag_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log('db_ot_tag_values table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_ot_tag_values`,
    });
    this.log('db_ot_tag_values table dropped');
  }
}
