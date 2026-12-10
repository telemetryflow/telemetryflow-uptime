import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Bi-temporal snapshot header for the K8s topology graph. One row per built
 * snapshot; the read path selects the newest `built_at <= asOf` per cluster/org.
 */
export class CreateK8sTopologySnapshotsTable1729000000010 extends BaseClickHouseMigration {
  name = 'CreateK8sTopologySnapshotsTable1729000000010';
  moduleName = 'monitoring-kubernetes-topology';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_topology_snapshots table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_topology_snapshots (
          snapshot_id String,
          cluster_id String,
          organization_id String,
          tenant_id String DEFAULT '',
          built_at DateTime64(3),
          view_mode LowCardinality(String),
          node_count UInt32,
          edge_count UInt32,
          summary_mode UInt8 DEFAULT 0,
          INDEX idx_org_cluster_time (organization_id, cluster_id, built_at) TYPE minmax GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(built_at)
        ORDER BY (organization_id, cluster_id, built_at)
        TTL toDateTime(built_at) + INTERVAL 7 DAY
      `,
    });
    this.log('db_k8s_topology_snapshots table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_topology_snapshots`,
    });
    this.log('db_k8s_topology_snapshots table dropped');
  }
}
