import { QueryHandler, IQueryHandler, QueryBus } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import {
  GetServiceTopologyQuery,
  GetTraceDependenciesQuery,
} from "@/modules/query/application/queries";
import { GetServiceBackendsQuery } from "../queries/GetServiceBackends.query";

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
  type: string;
  protocol?: string;
  requestRate?: number;
  errorRate?: number;
  avgLatency?: number;
  p99Latency?: number;
  isHealthy?: boolean;
  [key: string]: unknown;
}

type BackendKind = "database" | "cache" | "queue";
type BackendHealth = "healthy" | "degraded" | "unhealthy" | "unknown";

/** A single backing store the service depends on (trace-derived; deep cols null). */
interface ServiceBackend {
  id: string;
  name: string;
  kind: BackendKind;
  /** Engine (from protocol / db.system / messaging.system), null when unknown. */
  engine: string | null;
  protocol: string | null;
  requestRate: number | null;
  latency: number | null; // ms (trace-derived avg)
  errorRate: number | null; // % (trace-derived)
  health: BackendHealth;
  /** Resolved monitored-instance id if a real match exists, else null ("—"). */
  instanceId: string | null;
  /** The monitoring module the instance belongs to, when resolved. */
  instanceModule: string | null;
}

const BACKEND_KINDS = new Set<string>(["database", "cache", "queue"]);
// Protocol values that carry no real engine signal (generic transport).
const GENERIC_PROTOCOLS = new Set<string>(["", "tcp", "http", "https", "grpc"]);

/**
 * Get Service Backends Handler — Phase 6 (Backends: DB / Cache / Queue).
 *
 * DELEGATES (no new SQL) to GetServiceTopologyQuery (resolve the service) and
 * GetTraceDependenciesQuery (edges). The service's backing stores are the trace
 * dependency edges it ORIGINATES whose inferred type is database/cache/queue.
 * Everything surfaced is real (trace-derived). Deep-monitoring instance columns
 * stay null ("—") because there is no shared DB/Cache/Queue instance registry to
 * match against safely — no fabrication. Empty list + zeroed stats when the
 * service has no such dependency.
 */
@QueryHandler(GetServiceBackendsQuery)
export class GetServiceBackendsHandler
  implements IQueryHandler<GetServiceBackendsQuery>
{
  private readonly logger = new Logger(GetServiceBackendsHandler.name);

  constructor(private readonly queryBus: QueryBus) {}

  async execute(query: GetServiceBackendsQuery) {
    const wantName = query.name?.trim();
    const wantNs = query.namespace?.trim();

    // 1. Resolve the target service (id + canonical name).
    let allServices: TopologyServiceNode[] = [];
    try {
      const topology = (await this.queryBus.execute(
        new GetServiceTopologyQuery(query.tenantContext),
      )) as { services?: TopologyServiceNode[] } | null;
      allServices = Array.isArray(topology?.services) ? topology!.services : [];
    } catch (err) {
      this.logger.warn(`Backends topology resolve failed: ${err}`);
    }

    const target =
      allServices.find(
        (s) =>
          !!wantName && !!wantNs && s.name === wantName && s.namespace === wantNs,
      ) ??
      allServices.find((s) => s.id === query.serviceId) ??
      allServices.find((s) => !!wantName && s.name === wantName) ??
      allServices.find((s) => s.name === query.serviceId) ??
      null;

    const serviceName = wantName || target?.name || query.serviceId;
    const targetId = target?.id ?? null;
    const namespace = wantNs || target?.namespace || null;

    const serviceEnvelope = {
      id: query.serviceId,
      name: query.name ?? serviceName,
      namespace,
    };
    const emptyStat = { databases: 0, caches: 0, queues: 0, unhealthy: 0 };

    // 2. Trace-derived dependency edges — keep the ones the service ORIGINATES
    //    (it is the caller/source) that are typed database/cache/queue.
    let allEdges: TraceDependencyEdge[] = [];
    try {
      const deps = (await this.queryBus.execute(
        new GetTraceDependenciesQuery(query.tenantContext),
      )) as TraceDependencyEdge[] | null;
      allEdges = Array.isArray(deps) ? deps : [];
    } catch (err) {
      this.logger.warn(`Backends trace dependencies failed: ${err}`);
    }

    const backendEdges = allEdges.filter((e) => {
      if (!BACKEND_KINDS.has(e.type)) return false;
      if (targetId) return e.sourceServiceId === targetId;
      return e.sourceServiceName === serviceName;
    });

    if (backendEdges.length === 0) {
      return { service: serviceEnvelope, backends: [], stat: emptyStat };
    }

    // 3. Aggregate duplicate edges to the same store (by name + kind): a service
    //    may hit the same store over several spans. Max latency/error, sum rate.
    const byKey = new Map<string, ServiceBackend>();
    for (const e of backendEdges) {
      const kind = e.type as BackendKind;
      const name = String(e.targetServiceName ?? e.targetServiceId ?? "unknown");
      const key = `${kind}::${name}`;
      const protocol = (e.protocol ?? "").trim();
      const engine = GENERIC_PROTOCOLS.has(protocol.toLowerCase())
        ? null
        : protocol;
      const latency = this.num(e.avgLatency);
      const errorRate = this.num(e.errorRate);
      const requestRate = this.num(e.requestRate);

      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, {
          id: e.id,
          name,
          kind,
          engine,
          protocol: protocol || null,
          requestRate,
          latency,
          errorRate,
          health: this.healthFrom(errorRate),
          instanceId: null,
          instanceModule: null,
        });
        continue;
      }
      existing.requestRate = this.sum(existing.requestRate, requestRate);
      existing.latency = this.max(existing.latency, latency);
      existing.errorRate = this.max(existing.errorRate, errorRate);
      existing.health = this.healthFrom(existing.errorRate);
      if (!existing.engine && engine) existing.engine = engine;
    }

    const backends = Array.from(byKey.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    const stat = {
      databases: backends.filter((b) => b.kind === "database").length,
      caches: backends.filter((b) => b.kind === "cache").length,
      queues: backends.filter((b) => b.kind === "queue").length,
      unhealthy: backends.filter((b) => b.health === "unhealthy").length,
    };

    return { service: serviceEnvelope, backends, stat };
  }

  private num(v: unknown): number | null {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  }

  private sum(a: number | null, b: number | null): number | null {
    if (a === null) return b;
    if (b === null) return a;
    return Math.round((a + b) * 10) / 10;
  }

  private max(a: number | null, b: number | null): number | null {
    if (a === null) return b;
    if (b === null) return a;
    return Math.max(a, b);
  }

  /** Trace-derived health: error% thresholds; unknown when no error signal. */
  private healthFrom(errorRate: number | null): BackendHealth {
    if (errorRate === null) return "unknown";
    if (errorRate >= 10) return "unhealthy";
    if (errorRate > 1) return "degraded";
    return "healthy";
  }
}
