import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Raw per-flow traffic records ingested from agent-side sources
 * (Hubble / Caretta / Istio). One row per observed L3/L4/L7 flow sample.
 */
export class CreateK8sTrafficFlowsTable1730000000010 extends BaseClickHouseMigration {
  name = 'CreateK8sTrafficFlowsTable1730000000010';
  moduleName = 'monitoring-kubernetes-traffic';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_traffic_flows table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_traffic_flows (
          timestamp DateTime64(3),
          organization_id String,
          tenant_id String DEFAULT '',
          cluster_id String,
          source LowCardinality(String),
          source_workload String,
          source_namespace String,
          dest_workload String,
          dest_namespace String,
          protocol LowCardinality(String),
          port UInt16,
          l7_protocol LowCardinality(String) DEFAULT '',
          http_method LowCardinality(String) DEFAULT '',
          http_path String DEFAULT '',
          http_status UInt16 DEFAULT 0,
          bytes_sent UInt64 DEFAULT 0,
          bytes_recv UInt64 DEFAULT 0,
          packets UInt64 DEFAULT 0,
          verdict LowCardinality(String) DEFAULT 'forwarded',
          drop_reason String DEFAULT '',
          latency_ms Float32 DEFAULT 0,
          sample_ratio Float32 DEFAULT 1,
          INDEX idx_org_cluster_time (organization_id, cluster_id, timestamp) TYPE minmax GRANULARITY 1,
          INDEX idx_namespace dest_namespace TYPE bloom_filter GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, cluster_id, source_workload, dest_workload, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
      `,
    });
    this.log('db_k8s_traffic_flows table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_traffic_flows`,
    });
    this.log('db_k8s_traffic_flows table dropped');
  }
}
