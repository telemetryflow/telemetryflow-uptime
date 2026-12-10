export class QueryClickHouseMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    /**
     * Step in seconds. Determines which rollup table is used:
     *  step < 300      → raw (db_clickhouse_metrics)
     *  300 <= step < 3600 → 1-minute (db_clickhouse_metrics_1m)
     *  3600 <= step < 86400 → 1-hour (db_clickhouse_metrics_1h)
     *  step >= 86400   → 1-day (db_clickhouse_metrics_1d)
     */
    public readonly step: number = 60,
  ) {}
}
