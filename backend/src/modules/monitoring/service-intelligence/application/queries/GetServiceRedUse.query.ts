import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * Get Service RED/USE Query (Phase 3 — RED/USE realtime).
 *
 * Read-only. Delegates via the QueryBus (no new SQL) to:
 *  - GetServiceTraceMetricsQuery — RED (request rate, error rate, latency
 *    percentiles, top endpoints, RED time-series) from ClickHouse traces. This
 *    is gated on the SERVICEMAP_RED_FROM_TRACES flag / real trace data; when off
 *    or absent the RED fields come back empty and are surfaced as null (never
 *    fabricated).
 *  - GetServiceApplicationTrendsQuery — USE time-series (cpu/mem/disk/net) for
 *    the resolved application over the requested window.
 *
 * Resolves the target service by explicit `name` (falling back to the route id).
 */
export class GetServiceRedUseQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    /** Route id — typically `${namespace}/${name}` or the service name. */
    public readonly serviceId: string,
    /** Explicit service name (trace `service_name`); supplied by the UI. */
    public readonly name?: string,
    /** Optional namespace (used for the USE-trend delegation). */
    public readonly namespace?: string,
    /** USE-trend window (ISO-8601). Both required to compute USE trends. */
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
