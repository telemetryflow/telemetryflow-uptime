/**
 * Query to fetch a single workload's Resource Usage Trends time-series from
 * ClickHouse (raw kubernetes_metrics), powering the Resource Topology detail
 * drawer charts K8S10330-K8S10333.
 *
 * The workload's pods are matched by pod name (resource_name = workload OR
 * resource_name starts with `${workload}-`) within the given namespace — the
 * same linkage the snapshot uses (Deployment ← pods by name prefix).
 *
 * `start` / `end` are UTC epoch MILLISECONDS (the frontend globalTimeRange).
 */
export class GetResourceTopologyTrendsQuery {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly namespace: string,
    public readonly workload: string,
    public readonly kind: string,
    public readonly startMs: number,
    public readonly endMs: number,
  ) {}
}
