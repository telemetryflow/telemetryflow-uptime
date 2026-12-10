import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Edges belonging to a topology snapshot. `type` is one of the six core edge
 * kinds; `policy_effect` is the NetworkPolicy verdict (empty unless evaluated).
 */
export class CreateK8sTopologyEdgesTable1729000000030 extends BaseClickHouseMigration {
  name = 'CreateK8sTopologyEdgesTable1729000000030';
  moduleName = 'monitoring-kubernetes-topology';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_topology_edges table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_topology_edges (
          snapshot_id String,
          edge_id String,
          cluster_id String,
          organization_id String,
          built_at DateTime64(3),
          source_id String,
          target_id String,
          type LowCardinality(String),
          policy_effect LowCardinality(String) DEFAULT '',
          label String DEFAULT '',
          INDEX idx_org_cluster_time (organization_id, cluster_id, built_at) TYPE minmax GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(built_at)
        ORDER BY (snapshot_id, edge_id)
        TTL toDateTime(built_at) + INTERVAL 7 DAY
      `,
    });
    this.log('db_k8s_topology_edges table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_topology_edges`,
    });
    this.log('db_k8s_topology_edges table dropped');
  }
}
