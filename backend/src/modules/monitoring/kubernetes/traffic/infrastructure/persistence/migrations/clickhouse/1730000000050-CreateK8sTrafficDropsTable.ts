import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Dropped-flow stats (verdict = dropped) extracted from traffic flows.
 * One row per (source_workload, dest_workload, reason) sample bucket.
 */
export class CreateK8sTrafficDropsTable1730000000050 extends BaseClickHouseMigration {
  name = 'CreateK8sTrafficDropsTable1730000000050';
  moduleName = 'monitoring-kubernetes-traffic';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_traffic_drops table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_traffic_drops (
          timestamp DateTime64(3),
          organization_id String,
          cluster_id String,
          source_workload String,
          dest_workload String,
          reason LowCardinality(String) DEFAULT 'unknown',
          count UInt32 DEFAULT 1,
          INDEX idx_org_cluster_time (organization_id, cluster_id, timestamp) TYPE minmax GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, cluster_id, source_workload, dest_workload, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log('db_k8s_traffic_drops table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_traffic_drops`,
    });
    this.log('db_k8s_traffic_drops table dropped');
  }
}
