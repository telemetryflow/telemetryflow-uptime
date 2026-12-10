import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * VM Metrics Interval Views
 *
 * Adds 5m, 15m, and 6h materialized views to fill interval gaps
 * between existing 1h and 1d views.
 */
export class AddVMMetricsIntervalViews1711000000036 extends BaseClickHouseMigration {
  name = 'AddVMMetricsIntervalViews1711000000036';
  moduleName = 'monitoring-vm';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating vm_metrics 5m, 15m, 6h interval views...');

    // 5-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.vm_metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (vm_id, metric_name, unit, organization_id, workspace_id, tenant_id, five_minutes)
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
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
        GROUP BY five_minutes, vm_id, metric_name, unit, organization_id, workspace_id, tenant_id
      `,
    });

    // 15-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.vm_metrics_15m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (vm_id, metric_name, unit, organization_id, workspace_id, tenant_id, fifteen_minutes)
        AS SELECT
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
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
        GROUP BY fifteen_minutes, vm_id, metric_name, unit, organization_id, workspace_id, tenant_id
      `,
    });

    // 6-hour rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.vm_metrics_6h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (vm_id, metric_name, unit, organization_id, workspace_id, tenant_id, six_hours)
        AS SELECT
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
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
        GROUP BY six_hours, vm_id, metric_name, unit, organization_id, workspace_id, tenant_id
      `,
    });

    this.log('VM metrics interval views created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping vm_metrics interval views...');
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.vm_metrics_6h` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.vm_metrics_15m` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.vm_metrics_5m` });
    this.log('VM metrics interval views dropped');
  }
}
