import { QueryHandler, IQueryHandler, QueryBus } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import {
  GetServiceTopologyQuery,
  GetTraceDependenciesQuery,
  QueryLogsQuery,
} from "@/modules/query/application/queries";
import { TimeRange } from "@/modules/query/domain/value-objects";
import { GetServiceCorrelationsQuery } from "../queries/GetServiceCorrelations.query";

/** Minimal shape of a ServiceNode from GetServiceTopologyQuery. */
interface TopologyServiceNode {
  id: string;
  name: string;
  namespace?: string;
  [key: string]: unknown;
}

/** Minimal shape of a dependency edge from GetTraceDependenciesQuery. */
interface TraceDependencyEdge {
  id: string;
  sourceServiceId: string;
  targetServiceId: string;
  sourceServiceName?: string;
  targetServiceName?: string;
  [key: string]: unknown;
}

/** A single log row surfaced to the UI (subset of LogEntry — real fields only). */
interface CorrelatedLog {
  timestamp: string | null;
  severityText: string;
  severityNumber: number;
  serviceName: string;
  message: string;
  traceId: string | null;
  spanId: string | null;
}

/** OTEL severity number for ERROR (17) and above. */
const ERROR_SEVERITY_MIN = 17;
const RECENT_LOGS_LIMIT = 100;

/**
 * Get Service Correlations Handler — Phase 4.
 *
 * DELEGATES (no new SQL) to GetServiceTopologyQuery (nodes), the
 * GetTraceDependenciesQuery (edges) and QueryLogsQuery (logs). Builds the
 * trace-discovered service subgraph around the selected service and correlates
 * it with the service's recent + error logs. Nothing is fabricated — an absent
 * graph or log set comes back empty with zeroed stats.
 */
@QueryHandler(GetServiceCorrelationsQuery)
export class GetServiceCorrelationsHandler
  implements IQueryHandler<GetServiceCorrelationsQuery>
{
  private readonly logger = new Logger(GetServiceCorrelationsHandler.name);

  constructor(private readonly queryBus: QueryBus) {}

  async execute(query: GetServiceCorrelationsQuery) {
    const wantName = query.name?.trim();
    const wantNs = query.namespace?.trim();

    // 1. Topology nodes (real ServiceNode + RED metrics) — resolve the target.
    let allServices: TopologyServiceNode[] = [];
    try {
      const topology = (await this.queryBus.execute(
        new GetServiceTopologyQuery(query.tenantContext),
      )) as { services?: TopologyServiceNode[] } | null;
      allServices = Array.isArray(topology?.services) ? topology!.services : [];
    } catch (err) {
      this.logger.warn(`Correlation topology failed: ${err}`);
    }

    const target =
      allServices.find(
        (s) => !!wantName && !!wantNs && s.name === wantName && s.namespace === wantNs,
      ) ??
      allServices.find((s) => s.id === query.serviceId) ??
      allServices.find((s) => !!wantName && s.name === wantName) ??
      allServices.find((s) => s.name === query.serviceId) ??
      null;

    const serviceName = wantName || target?.name || query.serviceId;

    // 2. Trace-discovered dependency edges — keep only those touching the target.
    let allEdges: TraceDependencyEdge[] = [];
    try {
      const deps = (await this.queryBus.execute(
        new GetTraceDependenciesQuery(query.tenantContext),
      )) as TraceDependencyEdge[] | null;
      allEdges = Array.isArray(deps) ? deps : [];
    } catch (err) {
      this.logger.warn(`Correlation trace dependencies failed: ${err}`);
    }

    // Match edges by the resolved node id when known, else by service name.
    const targetId = target?.id ?? null;
    const edges = allEdges.filter((e) => {
      if (targetId) {
        return e.sourceServiceId === targetId || e.targetServiceId === targetId;
      }
      return (
        e.sourceServiceName === serviceName || e.targetServiceName === serviceName
      );
    });

    // 3. Build the correlated subgraph: the target node + its direct neighbours.
    const neighbourIds = new Set<string>();
    for (const e of edges) {
      neighbourIds.add(e.sourceServiceId);
      neighbourIds.add(e.targetServiceId);
    }
    if (targetId) neighbourIds.add(targetId);

    const byId = new Map(allServices.map((s) => [s.id, s]));
    const nodes: TopologyServiceNode[] = [];
    for (const id of neighbourIds) {
      const node = byId.get(id);
      if (node) nodes.push(node);
    }
    // If the target resolved but sits isolated (no edges), still show it alone.
    if (nodes.length === 0 && target) nodes.push(target);

    // 4. Correlated logs (recent + error) filtered by service_name.
    const timeRange =
      query.from && query.to
        ? TimeRange.fromStrings(query.from, query.to)
        : TimeRange.lastHours(1);

    const logs = await this.fetchLogs(query, serviceName, timeRange);
    const errorLogsCount = await this.countErrorLogs(query, serviceName, timeRange);

    const correlatedServices = Math.max(
      0,
      nodes.filter((n) => n.id !== targetId).length,
    );

    return {
      service: {
        id: query.serviceId,
        name: query.name ?? serviceName,
        namespace: query.namespace ?? target?.namespace ?? null,
      },
      graph: { nodes, edges },
      logs,
      stat: {
        traceDependencies: edges.length,
        errorLogs: errorLogsCount,
        totalLogs: logs.length,
        correlatedServices,
      },
    };
  }

  /** Recent logs for the service (all severities). Empty on absence/failure. */
  private async fetchLogs(
    query: GetServiceCorrelationsQuery,
    serviceName: string,
    timeRange: TimeRange,
  ): Promise<CorrelatedLog[]> {
    try {
      const result = (await this.queryBus.execute(
        new QueryLogsQuery(
          query.tenantContext,
          timeRange,
          { serviceName },
          { limit: RECENT_LOGS_LIMIT },
        ),
      )) as { data?: unknown[] } | null;
      const rows = Array.isArray(result?.data) ? result!.data : [];
      return rows.map((r) => this.toCorrelatedLog(r, serviceName));
    } catch (err) {
      this.logger.warn(`Correlation logs failed for "${serviceName}": ${err}`);
      return [];
    }
  }

  /** Count of ERROR-level (severityNumber >= 17) logs for the service. */
  private async countErrorLogs(
    query: GetServiceCorrelationsQuery,
    serviceName: string,
    timeRange: TimeRange,
  ): Promise<number> {
    try {
      const result = (await this.queryBus.execute(
        new QueryLogsQuery(
          query.tenantContext,
          timeRange,
          { serviceName, minSeverity: ERROR_SEVERITY_MIN },
          { limit: 1 },
        ),
      )) as { total?: number } | null;
      return typeof result?.total === "number" ? result.total : 0;
    } catch (err) {
      this.logger.warn(`Correlation error-log count failed for "${serviceName}": ${err}`);
      return 0;
    }
  }

  private toCorrelatedLog(row: unknown, fallbackService: string): CorrelatedLog {
    const r = (row ?? {}) as Record<string, unknown>;
    const ts = r.timestamp;
    let timestamp: string | null = null;
    if (ts instanceof Date) timestamp = ts.toISOString();
    else if (typeof ts === "string") timestamp = ts;
    return {
      timestamp,
      severityText: typeof r.severityText === "string" ? r.severityText : "",
      severityNumber: typeof r.severityNumber === "number" ? r.severityNumber : 0,
      serviceName:
        typeof r.serviceName === "string" && r.serviceName
          ? r.serviceName
          : fallbackService,
      message: typeof r.body === "string" ? r.body : "",
      traceId: typeof r.traceId === "string" && r.traceId ? r.traceId : null,
      spanId: typeof r.spanId === "string" && r.spanId ? r.spanId : null,
    };
  }
}
