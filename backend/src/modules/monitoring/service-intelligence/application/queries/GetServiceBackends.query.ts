import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * Get Service Backends Query (Phase 6 — Backends: DB / Cache / Queue).
 *
 * Read-only. Delegates via the QueryBus (no new SQL) to:
 *  - GetServiceTopologyQuery — trace-discovered service nodes, used to resolve
 *    the selected service (its id + canonical name).
 *  - GetTraceDependenciesQuery — trace-derived dependency edges. The service's
 *    backing stores are the edges it originates whose inferred type is
 *    `database`, `cache`, or `queue` (from OTEL `db.system` / `messaging.system`
 *    span attributes). Each such edge carries the store name, protocol/engine,
 *    and trace-derived latency + error rate.
 *
 * A backing store maps to a monitored DB/Cache/Queue instance ONLY when a real
 * name/host match exists; the DB-mon / Cache-mon / Queue-mon modules are split
 * per-engine with no shared instance registry, so deep-monitoring columns stay
 * "—" (null) unless such a match is proven — nothing is fabricated. When the
 * service has no database/cache/queue dependency, the list comes back empty
 * with zeroed stats.
 */
export class GetServiceBackendsQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    /** Route id — the ServiceNode id (deterministic `trace-svc-...`) or name. */
    public readonly serviceId: string,
    /** Explicit service name (trace `service_name`); supplied by the UI. */
    public readonly name?: string,
    /** Namespace — carried through for the response envelope. */
    public readonly namespace?: string,
    /** Window (ISO-8601). Reserved for future window filtering. */
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
