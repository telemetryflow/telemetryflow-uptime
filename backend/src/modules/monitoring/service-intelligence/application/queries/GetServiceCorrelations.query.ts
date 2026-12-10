import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * Get Service Correlations Query (Phase 4 — Correlation: trace ↔ log ↔ graph).
 *
 * Read-only. Delegates via the QueryBus (no new SQL) to:
 *  - GetServiceTopologyQuery — trace-discovered service nodes (ServiceNode with
 *    real RED metrics) used to resolve the selected service and its neighbours.
 *  - GetTraceDependenciesQuery — trace-discovered dependency edges; the subset
 *    that touches the selected service forms the correlated service graph.
 *  - QueryLogsQuery — the service's recent + error logs over the window
 *    (filtered by service_name).
 *
 * Everything is null/empty when no trace/log data exists (no fabrication).
 * Resolves the target service by explicit `name`/`namespace`, falling back to
 * the route id.
 */
export class GetServiceCorrelationsQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    /** Route id — the ServiceNode id (deterministic `trace-svc-...`) or name. */
    public readonly serviceId: string,
    /** Explicit service name (trace `service_name`); supplied by the UI. */
    public readonly name?: string,
    /** Optional namespace (used to disambiguate the resolved node). */
    public readonly namespace?: string,
    /** Log window (ISO-8601). Defaults to the last hour when absent. */
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
