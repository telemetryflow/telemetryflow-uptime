import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Session-table telemetry + per-minute rollup.
 *
 * The AggregatingMergeTree MV contains only GROUP BY keys plus *State
 * aggregates — no plain label columns.
 */
export class CreateFirewallSessionsTable1727000000060 extends BaseClickHouseMigration {
  name = 'CreateFirewallSessionsTable1727000000060';
  moduleName = 'monitoring-firewall';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_firewall_sessions table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_firewall_sessions (
          timestamp DateTime64(3),
          organization_id String,
          device_id String,
          active_sessions UInt64,
          session_limit UInt64,
          session_utilization_pct Float32,
          cps UInt32,
          tcp_sessions UInt64,
          udp_sessions UInt64,
          icmp_sessions UInt64
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, device_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log('db_firewall_sessions table created successfully');

    this.log('Creating db_firewall_sessions_1m materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_firewall_sessions_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(minute)
        ORDER BY (organization_id, device_id, minute)
        TTL toDateTime(minute) + INTERVAL 90 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS minute,
          organization_id,
          device_id,
          avgState(session_utilization_pct) AS avg_utilization_pct,
          maxState(session_utilization_pct) AS max_utilization_pct,
          maxState(active_sessions) AS max_active_sessions,
          avgState(cps) AS avg_cps
        FROM ${database}.db_firewall_sessions
        GROUP BY minute, organization_id, device_id
      `,
    });
    this.log('db_firewall_sessions_1m created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_firewall_sessions_1m` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_firewall_sessions` });
    this.log('db_firewall_sessions table + rollup dropped');
  }
}
