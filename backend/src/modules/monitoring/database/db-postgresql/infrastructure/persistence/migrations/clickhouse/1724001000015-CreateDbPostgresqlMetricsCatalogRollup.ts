import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * PostgreSQL DB-monitoring metrics — 5m catalog rollup (Metrics Explorer accel).
 *
 * `db_postgresql_metrics` (~6.3M rows/hr) is one of the two highest-volume metric
 * tables and — unlike `metrics`, `kubernetes_metrics` and `vm_metrics` — had no
 * 5m rollup suited to the catalog. The Metrics Explorer catalog
 * (`TelemetryTableService.queryMetricsCatalog`) unions every metric table and
 * aggregates per metric_name (last value + cardinality + value trend); scanning
 * this raw table pushed the catalog past its 60s guard
 * (`queryMetricsCatalog failed: Timeout exceeded`). The existing _1m/_1h/_1d
 * rollups are keyed `(instance_id, metric_name, …)` — org is NOT the leading
 * sort key — so an org-scoped catalog read still can't prune.
 *
 * This implicit-storage AggregatingMergeTree MV mirrors the proven `metrics_5m`
 * pattern (AddIntervalViews1704240000006): forward-only (no backfill — it fills
 * from the next insert), keyed `(organization_id, metric_name, instance_id,
 * five_minutes)` so the catalog's org-scoped per-metric_name read prunes to the
 * leading key. Columns are the minimal set the catalog needs:
 *   - organization_id + metric_name  → catalog grouping / scope
 *   - instance_id                     → cardinality dimension (distinct series)
 *   - avgState(value) + countState()  → last value + value trend
 *
 * NOTE: must run AFTER CreateDbPostgresqlMetricsTable1724001000010 (the source
 * table). The runner sorts globally by the numeric timestamp in the class name,
 * so this migration lives in the db-postgresql module (1724001*) — NOT the core
 * set (1704*), which would sort before the base table and fail with
 * UNKNOWN_TABLE.
 */
export class CreateDbPostgresqlMetricsCatalogRollup1724001000015 extends BaseClickHouseMigration {
  name = 'CreateDbPostgresqlMetricsCatalogRollup1724001000015';
  moduleName = 'monitoring-db-monitoring';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_postgresql_metrics_5m catalog rollup...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_postgresql_metrics_5m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, metric_name, instance_id, five_minutes)
        -- workspace_id/tenant_id are carried for scoping but are functionally
        -- dependent on instance_id (which is in the key), so they are kept out
        -- of the minimal catalog-pruning sort key intentionally. ClickHouse 26.x
        -- requires this to be declared explicitly for AggregatingMergeTree.
        SETTINGS allow_dimensions_outside_sorting_key = 1
        AS SELECT
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          organization_id,
          workspace_id,
          tenant_id,
          metric_name,
          instance_id,
          avgState(value) AS avg_value,
          countState() AS count
        FROM ${database}.db_postgresql_metrics
        GROUP BY five_minutes, organization_id, workspace_id, tenant_id, metric_name, instance_id
      `,
    });
    this.log('db_postgresql_metrics_5m created (forward-only)');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_postgresql_metrics_5m` });
  }
}
