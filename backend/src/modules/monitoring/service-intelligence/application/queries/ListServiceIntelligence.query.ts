import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * List Service Intelligence Query (Phase 1 — Discover Services)
 *
 * Read-only. Delegates to the existing GetServiceTopologyQuery (trace-first
 * service discovery) via the QueryBus and reshapes the result to
 * { services, summary } for the Service Intelligence surface. No new SQL.
 */
export class ListServiceIntelligenceQuery {
  constructor(public readonly tenantContext: TenantContext) {}
}
