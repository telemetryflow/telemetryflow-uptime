import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Per-minute service-pair rollup of traffic flows. Written directly by the
 * ingestion service (per-minute bucket sums), not a materialized view — a
 * SummingMergeTree over pure numeric sums + group keys avoids the
 * AggregatingMergeTree label-column pitfall.
 */
export class CreateK8sTrafficFlows1mTable1730000000020 extends BaseClickHouseMigration {
  name = 'CreateK8sTrafficFlows1mTable1730000000020';
  moduleName = 'monitoring-kubernetes-traffic';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_traffic_flows_1m table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_traffic_flows_1m (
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
        PARTITION BY toYYYYMMDD(period_start)
        ORDER BY (organization_id, cluster_id, src_workload, dst_workload, port, protocol, l7_protocol, period_start)
        TTL period_start + INTERVAL 90 DAY
      `,
    });
    this.log('db_k8s_traffic_flows_1m table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_traffic_flows_1m`,
    });
    this.log('db_k8s_traffic_flows_1m table dropped');
  }
}
