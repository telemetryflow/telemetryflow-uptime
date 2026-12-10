/**
 * Query to get Kubernetes overview data for the frontend dashboard
 *
 * @param interval Time window — selects appropriate ClickHouse MV:
 *   '1h'  → kubernetes_metrics_1m  (60 × 1-min points)
 *   '3h'  → kubernetes_metrics_5m  (36 × 5-min points)
 *   '6h'  → kubernetes_metrics_1h  (6 × 1-hour points)
 *   '24h' → kubernetes_metrics_6h  (4 × 6-hour points)
 *   '7d'  → kubernetes_metrics_1d  (7 × daily points)
 */
export class GetKubernetesOverviewQuery {
  constructor(
    public readonly organizationId?: string,
    public readonly workspaceId?: string,
    public readonly clusterId?: string,
    public readonly interval: string = "1h",
    public readonly namespace?: string,
    public readonly node?: string,
  ) {}
}
