export class QueryCockroachdbMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    /**
     * Step in seconds. Determines which rollup table is used:
     *  step < 60       → raw (db_cockroachdb_metrics)
     *  60 <= step < 3600 → 1-minute (db_cockroachdb_metrics_1m)
     *  3600 <= step < 86400 → 1-hour (db_cockroachdb_metrics_1h)
     *  step >= 86400   → 1-day (db_cockroachdb_metrics_1d)
     */
    public readonly step: number = 60,
  ) {}
}
