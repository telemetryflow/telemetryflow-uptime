import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Per-hour service-pair rollup of traffic flows (long-retention tier).
 * Same shape as the _1m table; written by the ingestion service.
 */
export class CreateK8sTrafficFlows1hTable1730000000030 extends BaseClickHouseMigration {
  name = 'CreateK8sTrafficFlows1hTable1730000000030';
  moduleName = 'monitoring-kubernetes-traffic';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_traffic_flows_1h table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_traffic_flows_1h (
          period_start DateTime,
          organization_id String,
          cluster_id String,
          src_workload String,
          dst_workload String,
          port UInt16,
          protocol LowCardinality(String),
          l7_protocol LowCardinality(String) DEFAULT '',
          flow_count UInt64 DEFAULT 0,
          bytes_sent UInt64 DEFAULT 0,
          bytes_recv UInt64 DEFAULT 0,
          request_count UInt64 DEFAULT 0,
          error_count UInt64 DEFAULT 0,
          latency_sum Float64 DEFAULT 0,
          latency_count UInt64 DEFAULT 0
        ) ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(period_start)
        ORDER BY (organization_id, cluster_id, src_workload, dst_workload, port, protocol, l7_protocol, period_start)
        TTL period_start + INTERVAL 730 DAY
      `,
    });
    this.log('db_k8s_traffic_flows_1h table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_traffic_flows_1h`,
    });
    this.log('db_k8s_traffic_flows_1h table dropped');
  }
}
