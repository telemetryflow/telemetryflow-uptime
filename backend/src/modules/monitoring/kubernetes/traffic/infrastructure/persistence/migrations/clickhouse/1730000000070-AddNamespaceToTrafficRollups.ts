import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Adds src_namespace / dst_namespace to the traffic rollups so the aggregated
 * service-pair flows can show the real namespace (was blank → "undefined/<wl>"
 * in the UI). Non-key String columns on SummingMergeTree are carried via any().
 */
export class AddNamespaceToTrafficRollups1730000000070 extends BaseClickHouseMigration {
  name = 'AddNamespaceToTrafficRollups1730000000070';
  moduleName = 'monitoring-kubernetes-traffic';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    for (const table of ['db_k8s_traffic_flows_1m', 'db_k8s_traffic_flows_1h']) {
      await client.command({
        query: `ALTER TABLE ${database}.${table}
                  ADD COLUMN IF NOT EXISTS src_namespace String DEFAULT '',
                  ADD COLUMN IF NOT EXISTS dst_namespace String DEFAULT ''`,
      });
      this.log(`${table}: added src_namespace / dst_namespace`);
    }
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    for (const table of ['db_k8s_traffic_flows_1m', 'db_k8s_traffic_flows_1h']) {
      await client.command({
        query: `ALTER TABLE ${database}.${table}
                  DROP COLUMN IF EXISTS src_namespace,
                  DROP COLUMN IF EXISTS dst_namespace`,
      });
    }
  }
}
