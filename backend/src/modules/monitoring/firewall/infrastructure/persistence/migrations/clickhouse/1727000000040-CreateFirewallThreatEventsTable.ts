import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateFirewallThreatEventsTable1727000000040 extends BaseClickHouseMigration {
  name = 'CreateFirewallThreatEventsTable1727000000040';
  moduleName = 'monitoring-firewall';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_firewall_threat_events table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_firewall_threat_events (
          timestamp DateTime64(3),
          organization_id String,
          tenant_id String DEFAULT '',
          device_id String,
          vendor LowCardinality(String),
          severity UInt8,
          threat_type LowCardinality(String),
          src_ip String,
          src_port UInt16,
          dst_ip String,
          dst_port UInt16,
          protocol LowCardinality(String),
          application String,
          url_category String,
          action LowCardinality(String),
          rule_name String,
          threat_id String,
          threat_name String,
          mitre_technique String,
          repeat_count UInt32 DEFAULT 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, device_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
      `,
    });
    this.log('db_firewall_threat_events table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_firewall_threat_events`,
    });
    this.log('db_firewall_threat_events table dropped');
  }
}
