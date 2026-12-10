import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateNetworkSensorReadingsTable1726000000010 extends BaseClickHouseMigration {
  name = 'CreateNetworkSensorReadingsTable1726000000010';
  moduleName = 'monitoring-network-infrastructure';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating network_sensor_readings table in ClickHouse...');

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.network_sensor_readings (
          timestamp DateTime64(3),
          organization_id String,
          workspace_id String DEFAULT '',
          probe_id String,
          device_id String,
          sensor_id String,
          sensor_type LowCardinality(String),
          metric_name LowCardinality(String),
          value Float64,
          status LowCardinality(String) DEFAULT 'none',
          unit LowCardinality(String) DEFAULT ''
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, device_id, sensor_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });

    this.log('network_sensor_readings table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping network_sensor_readings table from ClickHouse...');
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.network_sensor_readings`,
    });
    this.log('network_sensor_readings table dropped');
  }
}
