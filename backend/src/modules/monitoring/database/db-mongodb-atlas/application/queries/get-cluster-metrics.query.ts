/**
 * GetClusterMetrics Query
 *
 * Queries ClickHouse for Atlas cluster metrics with automatic
 * rollup table selection based on the time range.
 *
 * Time range logic:
 * - < 6h  → raw table (db_mongodb_atlas_metrics)
 * - < 48h → _1m MV (db_mongodb_atlas_metrics_1m)
 * - < 30d → _1h MV (db_mongodb_atlas_metrics_1h)
 * - >= 30d → _1d MV (db_mongodb_atlas_metrics_1d)
 */

export class GetClusterMetricsQuery {
  constructor(
    public readonly connectionId: string,
    public readonly orgId: string,
    public readonly clusterName?: string,
    public readonly measurementNames: string[] = [],
    public readonly from?: Date,
    public readonly to?: Date,
    public readonly granularity?: string,
  ) {}
}
