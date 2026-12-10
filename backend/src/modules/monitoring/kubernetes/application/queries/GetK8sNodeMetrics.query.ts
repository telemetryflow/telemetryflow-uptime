/**
 * Query to fetch per-node CPU, Memory, Disk and Network time-series from ClickHouse MVs.
 *
 * Interval → MV mapping (mirrors GetKubernetesOverviewQuery):
 *   '1h'  → kubernetes_metrics_1m  (60 × 1-min buckets)
 *   '3h'  → kubernetes_metrics_5m  (36 × 5-min buckets)
 *   '6h'  → kubernetes_metrics_1h  (6 × 1-hour buckets)
 *   '24h' → kubernetes_metrics_6h  (4 × 6-hour buckets)
 *   '7d'  → kubernetes_metrics_1d  (7 × daily buckets)
 */
export class GetK8sNodeMetricsQuery {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly interval: string = "1h",
  ) {}
}
