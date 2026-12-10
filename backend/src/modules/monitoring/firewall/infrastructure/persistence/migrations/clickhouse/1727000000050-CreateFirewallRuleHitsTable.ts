import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Per-rule hit-count telemetry + hourly rollup.
 *
 * The AggregatingMergeTree MV contains only GROUP BY keys plus *State
 * aggregates — no plain label columns (rule_name stays part of the sort key),
 * otherwise the view is rejected.
 */
export class CreateFirewallRuleHitsTable1727000000050 extends BaseClickHouseMigration {
  name = 'CreateFirewallRuleHitsTable1727000000050';
  moduleName = 'monitoring-firewall';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_firewall_rule_hits table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_firewall_rule_hits (
          timestamp DateTime64(3),
          organization_id String,
          device_id String,
          rule_id String,
          rule_name String,
          hit_count UInt64
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, device_id, rule_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log('db_firewall_rule_hits table created successfully');

    this.log('Creating db_firewall_rule_hits_1h materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_firewall_rule_hits_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, device_id, rule_id, rule_name, hour)
        TTL toDateTime(hour) + INTERVAL 180 DAY
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          organization_id,
          device_id,
          rule_id,
          rule_name,
          sumState(hit_count) AS hit_count_sum,
          maxState(hit_count) AS hit_count_max
        FROM ${database}.db_firewall_rule_hits
        GROUP BY hour, organization_id, device_id, rule_id, rule_name
      `,
    });
    this.log('db_firewall_rule_hits_1h created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_firewall_rule_hits_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_firewall_rule_hits` });
    this.log('db_firewall_rule_hits table + rollup dropped');
  }
}
