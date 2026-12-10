import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * DNS L7 query stats extracted from traffic flows (Hubble DNS visibility).
 * One row per (query, rcode) sample bucket.
 */
export class CreateK8sTrafficDnsTable1730000000040 extends BaseClickHouseMigration {
  name = 'CreateK8sTrafficDnsTable1730000000040';
  moduleName = 'monitoring-kubernetes-traffic';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_k8s_traffic_dns table in ClickHouse...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_k8s_traffic_dns (
          timestamp DateTime64(3),
          organization_id String,
          cluster_id String,
          query String,
          rcode LowCardinality(String) DEFAULT 'NoError',
          count UInt32 DEFAULT 1,
          avg_ttl Float32 DEFAULT 0,
          nx_count UInt32 DEFAULT 0,
          INDEX idx_org_cluster_time (organization_id, cluster_id, timestamp) TYPE minmax GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, cluster_id, query, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log('db_k8s_traffic_dns table created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_k8s_traffic_dns`,
    });
    this.log('db_k8s_traffic_dns table dropped');
  }
}
