import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * Get Service Resources Query (Phase 2 — Resources of a Service).
 *
 * Read-only. Delegates to the existing GetServiceApplicationsQuery (real
 * per-pod cpu/mem/disk/net from ClickHouse `kubernetes_metrics`) and, for the
 * USE time-series, GetServiceApplicationTrendsQuery — via the QueryBus. No new
 * SQL. Resolves the target application by its `${namespace}/${name}` identity
 * (falling back to id/name match) so the id in the route path is honoured.
 */
export class GetServiceResourcesQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    /** Route id — typically `${namespace}/${name}` (the application identity). */
    public readonly serviceId: string,
    /** Optional explicit name/namespace (robust match; supplied by the UI). */
    public readonly name?: string,
    public readonly namespace?: string,
    /** USE-trend window (ISO-8601). Both required to compute trends. */
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
