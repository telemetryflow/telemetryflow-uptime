import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateOtAlarmsTable1728000000070 extends BaseClickHouseMigration {
  name = 'CreateOtAlarmsTable1728000000070';
  moduleName = 'monitoring-ot';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_ot_alarms table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_ot_alarms (
          timestamp DateTime64(3),
          organization_id String,
          device_id String,
          device_name String,
          severity UInt8,
          alarm_type LowCardinality(String),
          tag_name String,
          message String,
          state LowCardinality(String),
          purdue_level UInt8,
          repeat_count UInt32 DEFAULT 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, device_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
      `,
    });
    this.log('db_ot_alarms table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_ot_alarms`,
    });
    this.log('db_ot_alarms table dropped');
  }
}
