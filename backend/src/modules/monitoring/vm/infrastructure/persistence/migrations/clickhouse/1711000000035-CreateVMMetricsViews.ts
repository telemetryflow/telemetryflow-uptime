import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateVMMetricsViews1711000000035 extends BaseClickHouseMigration {
  name = 'CreateVMMetricsViews1711000000035';
  moduleName = 'monitoring-vm';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating vm_metrics_1h materialized view in ClickHouse...');

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.vm_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (vm_id, metric_name, unit, organization_id, workspace_id, tenant_id, hour)
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          vm_id,
          metric_name,
          unit,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.vm_metrics
        GROUP BY hour, vm_id, metric_name, unit, organization_id, workspace_id, tenant_id
      `,
    });

    this.log('vm_metrics_1h materialized view created successfully');

    this.log('Creating vm_metrics_1d materialized view in ClickHouse...');

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.vm_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (vm_id, metric_name, unit, organization_id, workspace_id, tenant_id, day)
        AS SELECT
          toDate(timestamp) AS day,
          vm_id,
          metric_name,
          unit,
          organization_id,
          workspace_id,
          tenant_id,
          avgState(value) AS avg_value,
          minState(value) AS min_value,
          maxState(value) AS max_value,
          countState() AS count
        FROM ${database}.vm_metrics
        GROUP BY day, vm_id, metric_name, unit, organization_id, workspace_id, tenant_id
      `,
    });

    this.log('vm_metrics_1d materialized view created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping vm_metrics_1d materialized view from ClickHouse...');
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.vm_metrics_1d` });
    this.log('vm_metrics_1d materialized view dropped');

    this.log('Dropping vm_metrics_1h materialized view from ClickHouse...');
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.vm_metrics_1h` });
    this.log('vm_metrics_1h materialized view dropped');
  }
}
