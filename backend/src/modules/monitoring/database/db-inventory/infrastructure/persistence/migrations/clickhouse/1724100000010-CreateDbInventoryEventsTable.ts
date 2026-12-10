import type { ClickHouseMigration } from '@/database/shared/interfaces';
import type { ClickHouseClient } from '@clickhouse/client';

export class CreateDbInventoryEventsTable1724100000010 implements ClickHouseMigration {
  name = 'CreateDbInventoryEventsTable1724100000010';
  timestamp = 1724100000010;
  moduleName = 'monitoring-db-inventory';

  public async up(client: ClickHouseClient, database: string): Promise<void> {
    await client.exec({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_inventory_events (
          timestamp DateTime64(3),
          event_type LowCardinality(String),
          instance_id UUID,
          instance_type LowCardinality(String),
          instance_name String,
          actor String,
          old_value String DEFAULT '',
          new_value String DEFAULT '',
          details String DEFAULT '',
          organization_id String,
          workspace_id String DEFAULT ''
        )
        ENGINE = MergeTree
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, instance_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });
  }

  public async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.exec({ query: `DROP TABLE IF EXISTS ${database}.db_inventory_events` });
  }
}
