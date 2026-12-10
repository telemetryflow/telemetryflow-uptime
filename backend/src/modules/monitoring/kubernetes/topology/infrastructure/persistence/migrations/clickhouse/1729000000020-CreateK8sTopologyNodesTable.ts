import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Nodes belonging to a topology snapshot. `data` and `relationships` are JSON
 * strings (the node payload + computed refs). Bi-temporal by snapshot: the read
 * path joins on the resolved snapshot_id.
 */
export class CreateK8sTopologyNodesTable1729000000020 extends BaseClickHouseMigration {
  name = 'CreateK8sTopologyNodesTable1729000000020';
  moduleName = 'monitoring-kubernetes-topology';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_topology_nodes table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_topology_nodes (
          snapshot_id String,
          node_id String,
          cluster_id String,
          organization_id String,
          built_at DateTime64(3),
          kind LowCardinality(String),
          namespace String,
          name String,
          status LowCardinality(String),
          data String DEFAULT '',
          relationships String DEFAULT '',
          INDEX idx_org_cluster_time (organization_id, cluster_id, built_at) TYPE minmax GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(built_at)
        ORDER BY (snapshot_id, node_id)
        TTL toDateTime(built_at) + INTERVAL 7 DAY
      `,
    });
    this.log('db_k8s_topology_nodes table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_topology_nodes`,
    });
    this.log('db_k8s_topology_nodes table dropped');
  }
}
