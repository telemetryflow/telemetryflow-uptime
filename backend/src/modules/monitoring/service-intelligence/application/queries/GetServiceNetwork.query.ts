import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * Get Service Network Query (Phase 5 — Network correlation).
 *
 * Read-only. Delegates via the QueryBus (no new SQL) to:
 *  - GetServiceTopologyQuery — trace-discovered service nodes, used only to
 *    resolve the selected service's NAMESPACE (the real service↔network join
 *    key: Network Monitoring nodes carry a `namespace`).
 *  - GetNetworkMapQuery(tenantContext, cluster?, namespace) — the NWM
 *    network_map_nodes + network_map_connections for that namespace.
 *
 * The service maps to network data by NAMESPACE only (NWM is device/interface
 * based; there is no per-trace-service network signal). When the service has no
 * resolvable namespace, or the namespace has no network nodes, the graph/flows
 * come back empty with zeroed stats — nothing is fabricated.
 */
export class GetServiceNetworkQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    /** Route id — the ServiceNode id (deterministic `trace-svc-...`) or name. */
    public readonly serviceId: string,
    /** Explicit service name (trace `service_name`); supplied by the UI. */
    public readonly name?: string,
    /** Namespace — the real join key to NWM nodes; resolved from topology if absent. */
    public readonly namespace?: string,
    /** Window (ISO-8601). Reserved for future flow-window filtering. */
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
