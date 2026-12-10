import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Logger, NotFoundException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { DEFAULT_QUERY_LIMIT } from "@/shared/dto/pagination.dto";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  QueryServicesQuery,
  GetServiceByIdQuery,
  QueryServiceDependenciesQuery,
  GetServiceMapQuery,
  GetServiceTopologyQuery,
  GetTraceDependenciesQuery,
  GetServiceTraceMetricsQuery,
  GetServiceApplicationsQuery,
  GetServiceApplicationTrendsQuery,
} from "../../queries/monitoring";
import { bytesToMi } from "@/shared/utils/units";

// Explicit column lists (avoids SELECT alias.*)
const SERVICE_COLUMNS = [
  "s.id",
  "s.name",
  "s.type",
  "s.status",
  "s.version",
  "s.description",
  "s.endpoint",
  "s.namespace",
  "s.environment",
  "s.tags",
  "s.metadata",
  "s.organization_id",
  "s.workspace_id",
  "s.created_at",
  "s.updated_at",
  "s.deleted_at",
].join(", ");
const DEPENDENCY_COLUMNS = [
  "d.id",
  "d.source_service_id",
  "d.target_service_id",
  "d.type",
  "d.status",
  "d.protocol",
  "d.latency_ms",
  "d.error_rate",
  "d.request_rate",
  "d.metadata",
  "d.organization_id",
  "d.created_at",
  "d.updated_at",
  "d.deleted_at",
].join(", ");

/**
 * Query Services Handler
 * Lists services with filtering, pagination, and tenant context
 */
@QueryHandler(QueryServicesQuery)
export class QueryServicesHandler implements IQueryHandler<QueryServicesQuery> {
  private readonly logger = new Logger(QueryServicesHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryServicesQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = pagination?.offset ?? (page - 1) * limit;

    const qb = this.dataSource
      .createQueryBuilder()
      .select(SERVICE_COLUMNS)
      .from("service_map_services", "s")
      .where("s.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("s.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      qb.andWhere("s.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }

    // Apply filters
    if (filter?.name) {
      qb.andWhere("s.name ILIKE :name", { name: `%${filter.name}%` });
    }
    if (filter?.type) {
      qb.andWhere("s.type = :type", { type: filter.type });
    }
    if (filter?.status) {
      qb.andWhere("s.status = :status", { status: filter.status });
    }
    if (filter?.namespace) {
      qb.andWhere("s.namespace = :namespace", {
        namespace: filter.namespace,
      });
    }
    if (filter?.environment) {
      qb.andWhere("s.environment = :environment", {
        environment: filter.environment,
      });
    }
    if (filter?.tags && filter.tags.length > 0) {
      qb.andWhere("s.tags && :tags", { tags: filter.tags });
    }

    // Get total count
    const countQb = qb.clone();
    const countResult = await countQb.select("COUNT(*)", "count").getRawOne();
    const total = parseInt(countResult?.count || "0", 10);

    // Apply pagination
    qb.orderBy("s.created_at", "DESC");
    qb.limit(limit);
    qb.offset(offset);

    const raw = await qb.getRawMany();
    const totalPages = Math.ceil(total / limit);

    // Map raw columns (s_id, s_name, ...) to ServiceResponseDto shape
    const data = raw.map((r: any) => ({
      id: r.s_id,
      name: r.s_name,
      type: r.s_type,
      status: r.s_status,
      version: r.s_version,
      description: r.s_description,
      endpoint: r.s_endpoint,
      namespace: r.s_namespace,
      environment: r.s_environment,
      tags: r.s_tags ?? [],
      metadata: r.s_metadata ?? {},
      createdAt: r.s_created_at,
      updatedAt: r.s_updated_at,
    }));

    return {
      data,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Get Service By ID Handler
 */
@QueryHandler(GetServiceByIdQuery)
export class GetServiceByIdHandler implements IQueryHandler<GetServiceByIdQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetServiceByIdQuery) {
    const { tenantContext, serviceId } = query;

    const result = await this.dataSource
      .createQueryBuilder()
      .select(SERVICE_COLUMNS)
      .from("service_map_services", "s")
      .where("s.id = :serviceId", { serviceId })
      .andWhere("s.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("s.deleted_at IS NULL")
      .getRawOne();

    if (!result) {
      throw new NotFoundException(`Service with ID ${serviceId} not found`);
    }

    return {
      id: result.s_id,
      name: result.s_name,
      type: result.s_type,
      status: result.s_status,
      version: result.s_version,
      description: result.s_description,
      endpoint: result.s_endpoint,
      namespace: result.s_namespace,
      environment: result.s_environment,
      tags: result.s_tags ?? [],
      metadata: result.s_metadata ?? {},
      createdAt: result.s_created_at,
      updatedAt: result.s_updated_at,
    };
  }
}

/**
 * Query Service Dependencies Handler
 * Lists service dependencies with filtering and pagination
 */
@QueryHandler(QueryServiceDependenciesQuery)
export class QueryServiceDependenciesHandler implements IQueryHandler<QueryServiceDependenciesQuery> {
  private readonly logger = new Logger(QueryServiceDependenciesHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryServiceDependenciesQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = pagination?.offset ?? (page - 1) * limit;

    const qb = this.dataSource
      .createQueryBuilder()
      .select(DEPENDENCY_COLUMNS)
      .from("service_map_dependencies", "d")
      .where("d.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("d.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      qb.andWhere("d.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }

    // Apply filters
    if (filter?.sourceServiceId) {
      qb.andWhere("d.source_service_id = :sourceServiceId", {
        sourceServiceId: filter.sourceServiceId,
      });
    }
    if (filter?.targetServiceId) {
      qb.andWhere("d.target_service_id = :targetServiceId", {
        targetServiceId: filter.targetServiceId,
      });
    }
    if (filter?.type) {
      qb.andWhere("d.type = :type", { type: filter.type });
    }

    // Get total count
    const countQb = qb.clone();
    const countResult = await countQb.select("COUNT(*)", "count").getRawOne();
    const total = parseInt(countResult?.count || "0", 10);

    // Apply pagination
    qb.orderBy("d.created_at", "DESC");
    qb.limit(limit);
    qb.offset(offset);

    const data = await qb.getRawMany();
    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Get Service Map Handler
 * Returns the full service map: services and their dependencies
 */
@QueryHandler(GetServiceMapQuery)
export class GetServiceMapHandler implements IQueryHandler<GetServiceMapQuery> {
  private readonly logger = new Logger(GetServiceMapHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetServiceMapQuery) {
    const { tenantContext, namespace, environment } = query;

    // Query services
    const servicesQb = this.dataSource
      .createQueryBuilder()
      .select(SERVICE_COLUMNS)
      .from("service_map_services", "s")
      .where("s.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("s.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      servicesQb.andWhere("s.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }
    if (namespace) {
      servicesQb.andWhere("s.namespace = :namespace", { namespace });
    }
    if (environment) {
      servicesQb.andWhere("s.environment = :environment", { environment });
    }

    const services = await servicesQb.orderBy("s.name", "ASC").getRawMany();

    // Query dependencies for those services
    const dependenciesQb = this.dataSource
      .createQueryBuilder()
      .select(DEPENDENCY_COLUMNS)
      .from("service_map_dependencies", "d")
      .where("d.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("d.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      dependenciesQb.andWhere("d.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }

    if (services.length > 0) {
      const serviceIds = services.map((s: any) => s.id);
      dependenciesQb.andWhere(
        "(d.source_service_id IN (:...serviceIds) OR d.target_service_id IN (:...serviceIds))",
        { serviceIds },
      );
    }

    const dependencies = await dependenciesQb
      .orderBy("d.created_at", "DESC")
      .getRawMany();

    return {
      services,
      dependencies,
      totalServices: services.length,
      totalDependencies: dependencies.length,
    };
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Converts "my-service-name" → "My Service Name" */
function formatServiceName(name: string): string {
  return name
    .split(/[-_./]/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/**
 * Generates a deterministic pseudo-UUID from a seed string.
 */
function deterministicId(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  }
  const hex = Math.abs(h).toString(16).padStart(12, "0");
  return `00000000-0000-0000-0000-${hex}`;
}

/**
 * Infers service type from OTEL semantic conventions in span attributes.
 * Priority: db.system → messaging.system → rpc.system → span_kind → name pattern
 */
function inferServiceType(attrs: Record<string, string>): string {
  // db.system: postgresql, mysql, redis, clickhouse, mongodb, etc.
  const dbSystem = (attrs["db.system"] || "").toLowerCase();
  if (dbSystem) {
    if (/redis|memcache/.test(dbSystem)) return "cache";
    if (/kafka|rabbitmq|nats|pulsar|activemq/.test(dbSystem)) return "queue";
    return "database";
  }
  // messaging.system: kafka, rabbitmq, nats, etc.
  const msgSystem = (attrs["messaging.system"] || "").toLowerCase();
  if (msgSystem) return "queue";
  // rpc.system: grpc, etc.
  if (attrs["rpc.system"]) return "api";
  // http.method or http.request.method → api
  if (attrs["http.method"] || attrs["http.request.method"]) return "api";
  return "api";
}

/**
 * Infers service type from service name patterns (fallback when no span attrs).
 */
function inferServiceTypeFromName(name: string): string {
  const n = name.toLowerCase();
  if (/postgres|mysql|mongo|cassandra|elasticsearch|clickhouse|mariadb/.test(n)) return "database";
  if (/redis|memcache|cache/.test(n)) return "cache";
  if (/rabbit|kafka|nats|queue|mq|broker|pulsar/.test(n)) return "queue";
  if (/frontend|web|ui|dashboard|portal/.test(n)) return "frontend";
  if (/gateway|ingress|proxy|nginx|envoy|lb|traefik/.test(n)) return "gateway";
  if (/worker|job|task|cron|consumer|processor/.test(n)) return "worker";
  if (/storage|s3|gcs|blob|minio/.test(n)) return "storage";
  return "api";
}

/**
 * Infers dependency type and protocol from span attributes.
 */
function inferEdgeTypeAndProtocol(attrs: Record<string, string>): { type: string; protocol: string } {
  const dbSystem = (attrs["db.system"] || "").toLowerCase();
  if (dbSystem) {
    if (/redis|memcache/.test(dbSystem)) return { type: "cache", protocol: "tcp" };
    return { type: "database", protocol: dbSystem };
  }
  const msgSystem = (attrs["messaging.system"] || "").toLowerCase();
  if (msgSystem) return { type: "async", protocol: msgSystem };
  const rpcSystem = (attrs["rpc.system"] || "").toLowerCase();
  if (rpcSystem) return { type: "sync", protocol: rpcSystem };
  if (attrs["http.method"] || attrs["http.request.method"]) return { type: "sync", protocol: "http" };
  return { type: "sync", protocol: "http" };
}

function errorRateToStatus(errorRate: number): string {
  if (errorRate > 10) return "unhealthy";
  if (errorRate > 5) return "degraded";
  return "healthy";
}

// ── Topology Handler ────────────────────────────────────────────────────────

/**
 * Get Service Topology Handler — Kiali-style trace-first service discovery.
 *
 * PRIMARY source: ClickHouse `traces` table (OTLP spans).
 *   - Services are discovered from distinct `service_name` values.
 *   - Dependencies are discovered from parent-child span relationships.
 *   - RED metrics (Rate, Errors, Duration) are computed from real spans.
 *   - Service types are inferred from OTEL semantic conventions (db.system, etc.)
 *
 * SUPPLEMENTAL: InfraHealthProbe (live-probed latency for infra backing services).
 *
 * No fabricated/virtual nodes. If a service doesn't appear in traces, it's not shown.
 */
@QueryHandler(GetServiceTopologyQuery)
export class GetServiceTopologyHandler implements IQueryHandler<GetServiceTopologyQuery> {
  private readonly logger = new Logger(GetServiceTopologyHandler.name);
  private readonly cache = getModuleCache('query');

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(query: GetServiceTopologyQuery) {
    const cacheKey = MetricsCache.buildKey({
      handler: 'GetServiceTopology',
      organizationId: query.tenantContext.organizationId,
      workspaceId: query.tenantContext.workspaceId,
      timeBucket: Math.floor(Date.now() / 30000),
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached !== undefined) return cached;
    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(query: GetServiceTopologyQuery) {
    const { tenantContext } = query;
    const { organizationId } = tenantContext;
    const now = Date.now();
    // 30-min window (was 60): halves the trace scan + expensive quantile
    // aggregations while still covering recent activity. Real service→service
    // topology edges now come from the PG service_map_dependencies merge below,
    // so the trace window only needs to be wide enough for node RED metrics.
    const TRACE_WINDOW_MIN = 30;
    const traceFrom = new Date(now - TRACE_WINDOW_MIN * 60 * 1000);
    const traceTo = new Date(now);
    const tracesTable = this.clickhouse.qualifyTable("traces");

    // ── 1. Discover services & edges from OTEL traces (PRIMARY) ───────────
    let traceNodes: any[] = [];
    let traceEdges: any[] = [];

    try {
      const chClient = this.clickhouse.getClient();
      // Use parseDateTime64BestEffort to parse ISO 8601 strings into DateTime64(3).
      // - Full ISO string (with T separator and Z suffix) passed as {param:String}
      // - Use 'organizationId' param name for consistency
      const queryParams = {
        organizationId,
        from: traceFrom.toISOString(),
        to: traceTo.toISOString(),
      };
      this.logger.debug(`Service topology query: orgId=${organizationId}, from=${queryParams.from}, to=${queryParams.to}, table=${tracesTable}`);

      // The edge self-JOIN can be pathologically slow on a large trace volume
      // and ClickHouse's max_execution_time is not reliably enforced during the
      // JOIN build phase. Abort it client-side after a hard deadline so a slow
      // edge discovery can NEVER hang the request — the (cheap) node query still
      // returns and the service list renders with no edges.
      // 4s (was 12s): the trace edge self-JOIN is the topology's slowest part and
      // is now REDUNDANT for K8s topology (edges come from the PG service_map
      // merge below). Abort it quickly so a slow self-JOIN can't hold the request
      // — the cheap node query still returns and PG supplies the real edges.
      const EDGE_ABORT_MS = 4_000;
      const edgeAbort = AbortSignal.timeout(EDGE_ABORT_MS);

      const [nodesResult, edgesResult] = await Promise.allSettled([
        // Service nodes with full RED metrics + OTEL resource attributes
        chClient.query({
          query: `
            SELECT
              service_name,
              count()                                       AS span_count,
              countIf(status_code = 'ERROR')                AS error_count,
              avg(duration_ns / 1000000)                    AS avg_latency_ms,
              quantile(0.50)(duration_ns / 1000000)         AS p50_latency_ms,
              quantile(0.75)(duration_ns / 1000000)         AS p75_latency_ms,
              quantile(0.90)(duration_ns / 1000000)         AS p90_latency_ms,
              quantile(0.95)(duration_ns / 1000000)         AS p95_latency_ms,
              quantile(0.99)(duration_ns / 1000000)         AS p99_latency_ms,
              any(resource_attributes['telemetry.sdk.language'])   AS sdk_language,
              any(resource_attributes['telemetry.sdk.name'])       AS sdk_name,
              any(resource_attributes['service.version'])          AS svc_version,
              any(resource_attributes['deployment.environment'])   AS svc_environment,
              any(resource_attributes['service.namespace'])        AS svc_namespace,
              any(resource_attributes['service.instance.id'])      AS svc_instance_id,
              any(span_attributes['db.system'])                    AS db_system,
              any(span_attributes['messaging.system'])             AS messaging_system,
              any(span_attributes['rpc.system'])                   AS rpc_system,
              any(span_attributes['http.method'])                  AS http_method,
              any(span_attributes['http.request.method'])          AS http_request_method,
              uniqExact(resource_attributes['service.instance.id']) AS instance_count,
              max(timestamp)                                AS last_seen
            FROM ${tracesTable}
            WHERE organization_id = {organizationId:String}
              AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
              AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
              AND service_name != ''
            GROUP BY service_name
            ORDER BY span_count DESC
          `,
          query_params: queryParams,
          format: "JSONEachRow",
          // Node discovery is a cheap single-table GROUP BY; cap it anyway so a
          // pathological trace volume can never hang the HTTP request.
          clickhouse_settings: { max_execution_time: 20 },
        }),

        // Service-to-service edges with RED metrics + edge attributes
        chClient.query({
          query: `
            SELECT
              t1.service_name                                AS source_service,
              t2.service_name                                AS target_service,
              count()                                        AS call_count,
              countIf(t2.status_code = 'ERROR')              AS error_count,
              avg(t2.duration_ns / 1000000)                  AS avg_latency_ms,
              quantile(0.95)(t2.duration_ns / 1000000)       AS p95_latency_ms,
              quantile(0.99)(t2.duration_ns / 1000000)       AS p99_latency_ms,
              any(t2.span_attributes['db.system'])           AS db_system,
              any(t2.span_attributes['messaging.system'])    AS messaging_system,
              any(t2.span_attributes['rpc.system'])          AS rpc_system,
              any(t2.span_attributes['http.method'])         AS http_method,
              any(t2.span_attributes['http.request.method']) AS http_request_method
            FROM ${tracesTable} t1
            INNER JOIN ${tracesTable} t2
              ON t1.trace_id = t2.trace_id
             AND t1.span_id = t2.parent_span_id
             AND t1.organization_id = t2.organization_id
            WHERE t1.organization_id = {organizationId:String}
              AND t1.timestamp >= parseDateTime64BestEffort({from:String}, 3)
              AND t1.timestamp <= parseDateTime64BestEffort({to:String}, 3)
              AND t2.timestamp >= parseDateTime64BestEffort({from:String}, 3)
              AND t2.timestamp <= parseDateTime64BestEffort({to:String}, 3)
              AND t2.parent_span_id != ''
              AND t1.service_name != t2.service_name
              AND t1.service_name != ''
              AND t2.service_name != ''
            GROUP BY t1.service_name, t2.service_name
            ORDER BY call_count DESC
          `,
          query_params: queryParams,
          format: "JSONEachRow",
          // This is a self-JOIN of the traces table on trace_id; on a large
          // trace volume the default hash join loads the whole right side into
          // memory and can hang the request. partial_merge keeps memory bounded
          // and the settings make it fail fast; abort_signal is the hard backstop
          // because max_execution_time is not reliably enforced during the JOIN
          // build. Edges come back via Promise.allSettled, so a rejection/abort
          // here still lets the (cheap) node query populate the service list.
          abort_signal: edgeAbort,
          clickhouse_settings: {
            max_execution_time: 20,
            join_algorithm: "partial_merge",
            max_bytes_in_join: "3000000000",
          },
        }),
      ]);

      if (nodesResult.status === "fulfilled") {
        traceNodes = (await nodesResult.value.json()) as any[];
        this.logger.debug(`Trace discovery: found ${traceNodes.length} service(s)`);
      } else {
        this.logger.error(`Trace nodes query failed: ${nodesResult.reason}`);
      }
      if (edgesResult.status === "fulfilled") {
        traceEdges = (await edgesResult.value.json()) as any[];
        this.logger.debug(`Trace discovery: found ${traceEdges.length} edge(s)`);
      } else {
        this.logger.error(`Trace edges query failed: ${edgesResult.reason}`);
      }
    } catch (err) {
      this.logger.error(`Trace discovery failed — ClickHouse connection error: ${err}`);
    }

    // ── 2. Load infra health probe results (for enrichment only) ──────────
    const healthRows: { service_key: string; status: string; latency_ms: string | null }[] =
      await this.dataSource
        .query(`SELECT service_key, status, latency_ms FROM service_map_infra_health`)
        .catch(() => []);
    const infraHealthMap: Record<string, { status: string; latencyMs: number }> =
      Object.fromEntries(
        healthRows.map((r) => [
          r.service_key,
          { status: r.status, latencyMs: parseFloat(r.latency_ms || "0") || 0 },
        ]),
      );

    // ── 3. Build service nodes from trace data ─────────────────────────────
    const timeWindowSec = TRACE_WINDOW_MIN * 60;
    const services: any[] = traceNodes.map((n: any) => {
      const spanCount = parseInt(n.span_count) || 0;
      const errorCount = parseInt(n.error_count) || 0;
      const errorRate = spanCount > 0 ? Math.round((errorCount / spanCount) * 10000) / 100 : 0;
      const requestRate = Math.round((spanCount / timeWindowSec) * 60 * 10) / 10;
      const avgLatency = Math.round((parseFloat(n.avg_latency_ms) || 0) * 10) / 10;
      const p50 = Math.round((parseFloat(n.p50_latency_ms) || 0) * 10) / 10;
      const p75 = Math.round((parseFloat(n.p75_latency_ms) || 0) * 10) / 10;
      const p90 = Math.round((parseFloat(n.p90_latency_ms) || 0) * 10) / 10;
      const p95 = Math.round((parseFloat(n.p95_latency_ms) || 0) * 10) / 10;
      const p99 = Math.round((parseFloat(n.p99_latency_ms) || 0) * 10) / 10;
      const instanceCount = parseInt(n.instance_count) || 1;

      // Infer type from span attributes, then name
      const spanAttrs: Record<string, string> = {
        "db.system": n.db_system || "",
        "messaging.system": n.messaging_system || "",
        "rpc.system": n.rpc_system || "",
        "http.method": n.http_method || "",
        "http.request.method": n.http_request_method || "",
      };
      let serviceType = inferServiceType(spanAttrs);
      if (serviceType === "api") serviceType = inferServiceTypeFromName(n.service_name);

      return {
        id: deterministicId(`trace-svc-${n.service_name}-${organizationId}`),
        name: n.service_name,
        displayName: formatServiceName(n.service_name),
        type: serviceType,
        status: errorRateToStatus(errorRate),
        version: n.svc_version || "—",
        namespace: n.svc_namespace || "default",
        environment: n.svc_environment || "production",
        language: n.sdk_language || "",
        framework: n.sdk_name || "",
        owner: "",
        repository: "",
        description: `Discovered from OTEL traces (${spanCount.toLocaleString()} spans / ${TRACE_WINDOW_MIN}m)`,
        instances: instanceCount,
        tags: ["discovered", "traces"],
        metrics: {
          requestRate,
          errorRate,
          p50Latency: p50,
          p75Latency: p75,
          p90Latency: p90,
          p95Latency: p95,
          p99Latency: p99,
          avgLatency,
          successRate: Math.max(0, Math.round((100 - errorRate) * 100) / 100),
          throughput: Math.round(requestRate * (1 - errorRate / 100) * 10) / 10,
          saturation: 0,
          availability: errorRate < 10 ? 99.9 : errorRate < 20 ? 95 : 80,
        },
        metadata: {
          source: "traces",
          spanCount,
          errorCount,
          dbSystem: n.db_system || undefined,
          messagingSystem: n.messaging_system || undefined,
          rpcSystem: n.rpc_system || undefined,
        },
        createdAt: now,
        updatedAt: now,
        lastSeenAt: n.last_seen ? new Date(n.last_seen).getTime() : now,
      };
    });

    // ── 3a. Merge catalog metadata from service_map_services (PG) ─────────
    // Catalog entries enrich trace-discovered services with language, framework, owner.
    // Services in catalog but NOT in traces are shown with status "unknown" (no traffic).
    const catalogRows: any[] = await this.dataSource.query(
      `SELECT name, type, version, description, namespace, environment,
              tags, metadata, created_at, updated_at
       FROM service_map_services
       WHERE organization_id = $1
         AND deleted_at IS NULL
       ORDER BY name ASC`,
      [organizationId],
    ).catch(() => []);

    const catalogByName = new Map<string, any>(
      catalogRows.map((c: any) => [(c.name || "").toLowerCase(), c]),
    );

    // Enrich trace-discovered services with catalog metadata
    const traceServiceNames = new Set<string>();
    for (const svc of services) {
      traceServiceNames.add(svc.name.toLowerCase());
      const catalog = catalogByName.get(svc.name.toLowerCase());
      if (!catalog) continue;
      const meta = catalog.metadata || {};
      // Catalog metadata takes precedence for display fields
      if (meta.displayName) svc.displayName = meta.displayName;
      if (meta.language) svc.language = meta.language;
      if (meta.framework) svc.framework = meta.framework;
      if (meta.owner) svc.owner = meta.owner;
      if (meta.repository) svc.repository = meta.repository;
      if (catalog.description) svc.description = catalog.description;
      if (catalog.version) svc.version = catalog.version;
      if (catalog.namespace) svc.namespace = catalog.namespace;
      if (catalog.environment) svc.environment = catalog.environment;
      // clusterName is stamped onto catalog metadata by SyncK8sServices (k8s-synced services).
      if (meta.clusterName) svc.cluster = meta.clusterName;
      const catalogTags = Array.isArray(catalog.tags) ? catalog.tags : [];
      if (catalogTags.length) svc.tags = [...new Set([...svc.tags, ...catalogTags])];
    }

    // Add catalog services that have NO trace traffic (status "unknown")
    for (const [name, catalog] of catalogByName) {
      if (traceServiceNames.has(name)) continue;
      const meta = catalog.metadata || {};
      const catalogTags = Array.isArray(catalog.tags) ? catalog.tags : [];
      services.push({
        id: deterministicId(`cat-svc-${name}-${organizationId}`),
        name: catalog.name,
        displayName: meta.displayName || formatServiceName(catalog.name),
        type: (catalog.type || "api").toLowerCase(),
        status: "unknown",
        version: catalog.version || "—",
        namespace: catalog.namespace || "default",
        environment: catalog.environment || "production",
        language: meta.language || "",
        framework: meta.framework || "",
        owner: meta.owner || "",
        repository: meta.repository || "",
        description: catalog.description || "",
        instances: 0,
        cluster: meta.clusterName || undefined,
        tags: [...catalogTags, "catalog"],
        metrics: {
          requestRate: 0, errorRate: 0,
          p50Latency: 0, p75Latency: 0, p90Latency: 0, p95Latency: 0, p99Latency: 0,
          avgLatency: 0, successRate: 100, throughput: 0, saturation: 0, availability: 0,
        },
        metadata: { source: "catalog" },
        createdAt: catalog.created_at ? new Date(catalog.created_at).getTime() : now,
        updatedAt: catalog.updated_at ? new Date(catalog.updated_at).getTime() : now,
        lastSeenAt: catalog.updated_at ? new Date(catalog.updated_at).getTime() : now,
      });
    }

    this.logger.debug(`Service topology: ${services.length} total (${traceNodes.length} from traces, ${catalogRows.length} from catalog)`);

    // ── 3b. Enrich with cluster / provider / region / serviceIdentity ──────
    // Real sources only:
    //  - serviceIdentity: stable "<namespace>/<name>" workload identity (there is
    //    no ServiceAccount / SPIFFE identity in trace or catalog data, so the
    //    namespace-scoped name IS the defined identity).
    //  - cluster: set above from catalog metadata.clusterName (k8s-synced services).
    //  - provider / region: real columns on kubernetes_clusters, resolved by cluster name.
    // Trace-only services with no k8s catalog entry have no cluster, so provider/
    // region stay undefined (not fabricated).
    const clusterMetaRows: Array<{
      name: string;
      provider: string | null;
      region: string | null;
    }> = await this.dataSource
      .query(
        `SELECT name, provider, region FROM kubernetes_clusters
          WHERE organization_id = $1 AND deleted_at IS NULL`,
        [organizationId],
      )
      .catch(() => []);
    const clusterByName = new Map(clusterMetaRows.map((c) => [c.name, c]));
    for (const svc of services) {
      svc.serviceIdentity = `${svc.namespace}/${svc.name}`;
      if (svc.cluster) {
        const c = clusterByName.get(svc.cluster);
        if (c) {
          if (c.provider) svc.provider = c.provider;
          if (c.region) svc.region = c.region;
        }
      }
    }

    // ── 4. Enrich infra-type services with health probe data ───────────────
    // Maps service names to infra health probe keys
    const infraNameToKey: Record<string, string> = {
      postgresql: "postgres",
      postgres: "postgres",
      clickhouse: "clickhouse",
      redis: "redis-cache",
      nats: "nats",
    };
    for (const svc of services) {
      const key = infraNameToKey[svc.name.toLowerCase()];
      if (key && infraHealthMap[key]) {
        const probe = infraHealthMap[key];
        svc.status = probe.status === "healthy" ? "healthy" : "unhealthy";
        if (probe.latencyMs > 0 && svc.metrics.avgLatency === 0) {
          svc.metrics.avgLatency = probe.latencyMs;
          svc.metrics.p50Latency = Math.round(probe.latencyMs * 0.8 * 10) / 10;
          svc.metrics.p95Latency = Math.round(probe.latencyMs * 1.5 * 10) / 10;
          svc.metrics.p99Latency = Math.round(probe.latencyMs * 2.0 * 10) / 10;
        }
      }
    }

    // ── 5. Build dependency edges from trace parent-child spans ────────────
    const serviceIdByName = new Map<string, string>();
    for (const s of services) {
      serviceIdByName.set((s.name as string).toLowerCase(), s.id as string);
    }
    const serviceIdSet = new Set(services.map((s) => s.id));

    const dependencies: any[] = traceEdges
      .map((e: any) => {
        const callCount = parseInt(e.call_count) || 0;
        const errorCount = parseInt(e.error_count) || 0;
        const avgLatency = Math.round((parseFloat(e.avg_latency_ms) || 0) * 10) / 10;
        const p95Latency = Math.round((parseFloat(e.p95_latency_ms) || 0) * 10) / 10;
        const p99Latency = Math.round((parseFloat(e.p99_latency_ms) || 0) * 10) / 10;
        const requestRate = Math.round((callCount / timeWindowSec) * 60 * 10) / 10;
        const errorRate = callCount > 0
          ? Math.round((errorCount / callCount) * 10000) / 100
          : 0;

        const sourceId = serviceIdByName.get((e.source_service as string).toLowerCase());
        const targetId = serviceIdByName.get((e.target_service as string).toLowerCase());
        if (!sourceId || !targetId) return null;

        // Infer edge type from span attributes
        const edgeAttrs: Record<string, string> = {
          "db.system": e.db_system || "",
          "messaging.system": e.messaging_system || "",
          "rpc.system": e.rpc_system || "",
          "http.method": e.http_method || "",
          "http.request.method": e.http_request_method || "",
        };
        const { type: edgeType, protocol } = inferEdgeTypeAndProtocol(edgeAttrs);

        return {
          id: deterministicId(
            `trace-dep-${e.source_service}-${e.target_service}-${organizationId}`,
          ),
          sourceServiceId: sourceId,
          targetServiceId: targetId,
          type: edgeType,
          protocol,
          requestRate,
          errorRate,
          avgLatency,
          p95Latency,
          p99Latency,
          isHealthy: errorRate < 10,
          isCriticalPath: callCount > 100 || edgeType === "database",
          metadata: { callCount },
          discoveredAt: now,
          lastSeenAt: now,
        };
      })
      .filter((d: any): d is NonNullable<typeof d> =>
        d !== null &&
        serviceIdSet.has(d.sourceServiceId) &&
        serviceIdSet.has(d.targetServiceId),
      );

    // ── 5a. Merge K8s topology edges from PostgreSQL service_map_dependencies ─
    // Trace-derived edges only exist for multi-service traces; the K8s Ingress
    // sync records real Ingress→Service topology in service_map_dependencies.
    // Merge those (mapped to node ids BY SERVICE NAME, since PG deps store PG
    // service UUIDs, not the trace/catalog deterministic node ids) so the graph
    // shows real dependency edges even when traces are single-service. Deduped
    // against the trace edges by source→target node pair.
    try {
      const pgDeps: Array<{
        source_name: string;
        target_name: string;
        protocol: string | null;
        dep_type: string | null;
      }> = await this.dataSource
        .query(
          `SELECT ss.name AS source_name, ts.name AS target_name,
                  d.protocol AS protocol, d.type AS dep_type
             FROM service_map_dependencies d
             JOIN service_map_services ss ON ss.id = d.source_service_id
             JOIN service_map_services ts ON ts.id = d.target_service_id
            WHERE d.organization_id = $1
              AND d.source_service_id <> d.target_service_id`,
          [organizationId],
        )
        .catch(() => []);

      const existingPairs = new Set(
        dependencies.map((d) => `${d.sourceServiceId}→${d.targetServiceId}`),
      );
      for (const dep of pgDeps) {
        const sourceId = serviceIdByName.get((dep.source_name || "").toLowerCase());
        const targetId = serviceIdByName.get((dep.target_name || "").toLowerCase());
        if (!sourceId || !targetId || sourceId === targetId) continue;
        const pairKey = `${sourceId}→${targetId}`;
        if (existingPairs.has(pairKey)) continue;
        existingPairs.add(pairKey);
        dependencies.push({
          id: deterministicId(
            `pg-dep-${dep.source_name}-${dep.target_name}-${organizationId}`,
          ),
          sourceServiceId: sourceId,
          targetServiceId: targetId,
          type: (dep.dep_type as string) || "sync",
          protocol: dep.protocol || "http",
          requestRate: 0,
          errorRate: 0,
          avgLatency: 0,
          p95Latency: 0,
          p99Latency: 0,
          isHealthy: true,
          isCriticalPath: false,
          metadata: { source: "service_map_dependencies" },
          discoveredAt: now,
          lastSeenAt: now,
        });
      }
      this.logger.debug(
        `Service topology: ${dependencies.length} edge(s) total after PG service_map_dependencies merge`,
      );
    } catch (err) {
      this.logger.error(`PG dependency merge failed: ${err}`);
    }

    // ── 6. Summary ─────────────────────────────────────────────────────────
    const healthyCount = services.filter((s) => s.status === "healthy").length;
    const degradedCount = services.filter((s) => s.status === "degraded").length;
    const unhealthyCount = services.filter((s) => s.status === "unhealthy").length;
    const criticalDeps = dependencies.filter((d) => d.isCriticalPath).length;
    const avgRequestRate = services.length > 0
      ? Math.round(services.reduce((sum, s) => sum + s.metrics.requestRate, 0) / services.length * 10) / 10
      : 0;
    const avgErrorRate = services.length > 0
      ? Math.round(services.reduce((sum, s) => sum + s.metrics.errorRate, 0) / services.length * 100) / 100
      : 0;
    const avgLatency = services.length > 0
      ? Math.round(services.reduce((sum, s) => sum + s.metrics.avgLatency, 0) / services.length * 10) / 10
      : 0;

    return {
      services,
      dependencies,
      summary: {
        totalServices: services.length,
        healthyServices: healthyCount,
        degradedServices: degradedCount,
        unhealthyServices: unhealthyCount,
        totalDependencies: dependencies.length,
        criticalPathDependencies: criticalDeps,
        avgRequestRate,
        avgErrorRate,
        avgLatency,
      },
      generatedAt: now,
    };
  }
}

// ── Trace-Based Dependencies Handler ────────────────────────────────────────

/**
 * Returns service-to-service dependency edges discovered from ClickHouse traces.
 * Uses parent-child span join to find real call relationships.
 */
@QueryHandler(GetTraceDependenciesQuery)
export class GetTraceDependenciesHandler implements IQueryHandler<GetTraceDependenciesQuery> {
  private readonly logger = new Logger(GetTraceDependenciesHandler.name);
  private readonly cache = getModuleCache('query');

  constructor(private readonly clickhouse: ClickHouseService) {}

  async execute(query: GetTraceDependenciesQuery) {
    const cacheKey = MetricsCache.buildKey({
      handler: 'GetTraceDependencies',
      organizationId: query.tenantContext.organizationId,
      timeBucket: Math.floor(Date.now() / 30000),
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached !== undefined) return cached;
    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(query: GetTraceDependenciesQuery) {
    const { tenantContext } = query;
    const { organizationId } = tenantContext;
    const now = Date.now();
    const TRACE_WINDOW_MIN = 60;
    const traceFrom = new Date(now - TRACE_WINDOW_MIN * 60 * 1000);
    const traceTo = new Date(now);
    const tracesTable = this.clickhouse.qualifyTable("traces");
    const timeWindowSec = TRACE_WINDOW_MIN * 60;

    try {
      const chClient = this.clickhouse.getClient();
      const result = await chClient.query({
        query: `
          SELECT
            t1.service_name                                AS source_service,
            t2.service_name                                AS target_service,
            count()                                        AS call_count,
            countIf(t2.status_code = 'ERROR')              AS error_count,
            avg(t2.duration_ns / 1000000)                  AS avg_latency_ms,
            quantile(0.95)(t2.duration_ns / 1000000)       AS p95_latency_ms,
            quantile(0.99)(t2.duration_ns / 1000000)       AS p99_latency_ms,
            any(t2.span_attributes['db.system'])           AS db_system,
            any(t2.span_attributes['messaging.system'])    AS messaging_system,
            any(t2.span_attributes['rpc.system'])          AS rpc_system,
            any(t2.span_attributes['http.method'])         AS http_method,
            any(t2.span_attributes['http.request.method']) AS http_request_method
          FROM ${tracesTable} t1
          INNER JOIN ${tracesTable} t2
            ON t1.trace_id = t2.trace_id
           AND t1.span_id = t2.parent_span_id
           AND t1.organization_id = t2.organization_id
          WHERE t1.organization_id = {organizationId:String}
            AND t1.timestamp >= parseDateTime64BestEffort({from:String}, 3)
            AND t1.timestamp <= parseDateTime64BestEffort({to:String}, 3)
            AND t2.timestamp >= parseDateTime64BestEffort({from:String}, 3)
            AND t2.timestamp <= parseDateTime64BestEffort({to:String}, 3)
            AND t1.service_name != t2.service_name
            AND t1.service_name != ''
            AND t2.service_name != ''
          GROUP BY t1.service_name, t2.service_name
          ORDER BY call_count DESC
        `,
        query_params: {
          organizationId,
          from: traceFrom.toISOString(),
          to: traceTo.toISOString(),
        },
        format: "JSONEachRow",
      });

      const edges = (await result.json()) as any[];
      return edges.map((e: any) => {
        const callCount = parseInt(e.call_count) || 0;
        const errorCount = parseInt(e.error_count) || 0;
        const avgLatency = Math.round((parseFloat(e.avg_latency_ms) || 0) * 10) / 10;
        const p95Latency = Math.round((parseFloat(e.p95_latency_ms) || 0) * 10) / 10;
        const p99Latency = Math.round((parseFloat(e.p99_latency_ms) || 0) * 10) / 10;
        const requestRate = Math.round((callCount / timeWindowSec) * 60 * 10) / 10;
        const errorRate = callCount > 0
          ? Math.round((errorCount / callCount) * 10000) / 100
          : 0;

        const edgeAttrs: Record<string, string> = {
          "db.system": e.db_system || "",
          "messaging.system": e.messaging_system || "",
          "rpc.system": e.rpc_system || "",
          "http.method": e.http_method || "",
          "http.request.method": e.http_request_method || "",
        };
        const { type: edgeType, protocol } = inferEdgeTypeAndProtocol(edgeAttrs);

        return {
          id: deterministicId(
            `trace-dep-${e.source_service}-${e.target_service}-${organizationId}`,
          ),
          sourceServiceId: deterministicId(`trace-svc-${e.source_service}-${organizationId}`),
          targetServiceId: deterministicId(`trace-svc-${e.target_service}-${organizationId}`),
          sourceServiceName: e.source_service,
          targetServiceName: e.target_service,
          type: edgeType,
          protocol,
          requestRate,
          errorRate,
          avgLatency,
          p95Latency,
          p99Latency,
          isHealthy: errorRate < 10,
          isCriticalPath: callCount > 100 || edgeType === "database",
          metadata: { callCount },
          discoveredAt: now,
          lastSeenAt: now,
        };
      });
    } catch (err) {
      this.logger.warn(`Trace dependency query failed: ${err}`);
      return [];
    }
  }
}

// ── Service Trace Metrics Handler ───────────────────────────────────────────

/**
 * Returns detailed per-service metrics from ClickHouse traces.
 * Includes: RED metrics, latency percentiles, top endpoints (span_name),
 * and time-series data points.
 */
@QueryHandler(GetServiceTraceMetricsQuery)
export class GetServiceTraceMetricsHandler implements IQueryHandler<GetServiceTraceMetricsQuery> {
  private readonly logger = new Logger(GetServiceTraceMetricsHandler.name);
  private readonly cache = getModuleCache('query');

  constructor(private readonly clickhouse: ClickHouseService) {}

  async execute(query: GetServiceTraceMetricsQuery) {
    const cacheKey = MetricsCache.buildKey({
      handler: 'GetServiceTraceMetrics',
      organizationId: query.tenantContext.organizationId,
      serviceName: query.serviceName,
      timeBucket: Math.floor(Date.now() / 30000),
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached !== undefined) return cached;
    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(query: GetServiceTraceMetricsQuery) {
    const { tenantContext, serviceName } = query;
    const { organizationId } = tenantContext;
    const now = Date.now();
    const HOURS = 24;
    const traceFrom = new Date(now - HOURS * 60 * 60 * 1000);
    const traceTo = new Date(now);
    const tracesTable = this.clickhouse.qualifyTable("traces");
    const queryParams = {
      organizationId,
      svcName: serviceName,
      from: traceFrom.toISOString(),
      to: traceTo.toISOString(),
    };

    try {
      const chClient = this.clickhouse.getClient();

      const [endpointsResult, timeseriesResult] = await Promise.allSettled([
        // Top endpoints (by span_name)
        chClient.query({
          query: `
            SELECT
              span_name,
              any(span_attributes['http.method'])         AS http_method,
              any(span_attributes['http.request.method']) AS http_request_method,
              any(span_attributes['http.route'])          AS http_route,
              any(span_attributes['http.target'])         AS http_target,
              count()                                     AS span_count,
              countIf(status_code = 'ERROR')              AS error_count,
              avg(duration_ns / 1000000)                  AS avg_latency_ms,
              quantile(0.50)(duration_ns / 1000000)       AS p50_latency_ms,
              quantile(0.95)(duration_ns / 1000000)       AS p95_latency_ms,
              quantile(0.99)(duration_ns / 1000000)       AS p99_latency_ms
            FROM ${tracesTable}
            WHERE organization_id = {organizationId:String}
              AND service_name = {svcName:String}
              AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
              AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
              AND span_name != ''
            GROUP BY span_name
            ORDER BY span_count DESC
            LIMIT 20
          `,
          query_params: queryParams,
          format: "JSONEachRow",
        }),

        // Time-series: 15-minute buckets over 24 hours
        chClient.query({
          query: `
            SELECT
              toStartOfFifteenMinutes(timestamp) AS bucket,
              count()                            AS span_count,
              countIf(status_code = 'ERROR')     AS error_count,
              avg(duration_ns / 1000000)         AS avg_latency_ms,
              quantile(0.95)(duration_ns / 1000000) AS p95_latency_ms
            FROM ${tracesTable}
            WHERE organization_id = {organizationId:String}
              AND service_name = {svcName:String}
              AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
              AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
            GROUP BY bucket
            ORDER BY bucket ASC
          `,
          query_params: queryParams,
          format: "JSONEachRow",
        }),
      ]);

      // Parse top endpoints
      let topEndpoints: any[] = [];
      if (endpointsResult.status === "fulfilled") {
        const rows = (await endpointsResult.value.json()) as any[];
        topEndpoints = rows.map((r: any) => {
          const spanCount = parseInt(r.span_count) || 0;
          const errorCount = parseInt(r.error_count) || 0;
          const method = r.http_method || r.http_request_method || "";
          const path = r.http_route || r.http_target || r.span_name;
          return {
            path,
            method: method.toUpperCase() || "INTERNAL",
            requestRate: Math.round((spanCount / (HOURS * 60)) * 60 * 10) / 10,
            errorRate: spanCount > 0 ? Math.round((errorCount / spanCount) * 10000) / 100 : 0,
            avgLatency: Math.round((parseFloat(r.avg_latency_ms) || 0) * 10) / 10,
            p50Latency: Math.round((parseFloat(r.p50_latency_ms) || 0) * 10) / 10,
            p95Latency: Math.round((parseFloat(r.p95_latency_ms) || 0) * 10) / 10,
            p99Latency: Math.round((parseFloat(r.p99_latency_ms) || 0) * 10) / 10,
          };
        });
      }

      // Parse time-series
      let latencyTimeSeries: [number, number][] = [];
      let requestRateTimeSeries: [number, number][] = [];
      let errorRateTimeSeries: [number, number][] = [];
      if (timeseriesResult.status === "fulfilled") {
        const rows = (await timeseriesResult.value.json()) as any[];
        for (const r of rows) {
          const ts = new Date(r.bucket).getTime();
          const spanCount = parseInt(r.span_count) || 0;
          const errorCount = parseInt(r.error_count) || 0;
          latencyTimeSeries.push([ts, Math.round((parseFloat(r.avg_latency_ms) || 0) * 10) / 10]);
          requestRateTimeSeries.push([ts, Math.round((spanCount / 900) * 60 * 10) / 10]); // 900s = 15min
          errorRateTimeSeries.push([ts, spanCount > 0 ? Math.round((errorCount / spanCount) * 10000) / 100 : 0]);
        }
      }

      return {
        serviceName,
        topEndpoints,
        timeSeries: {
          latency: latencyTimeSeries,
          requestRate: requestRateTimeSeries,
          errorRate: errorRateTimeSeries,
        },
        resourceUtilization: null, // Not available from traces — requires metrics/agent data
      };
    } catch (err) {
      this.logger.warn(`Service trace metrics query failed for ${serviceName}: ${err}`);
      return {
        serviceName,
        topEndpoints: [],
        timeSeries: { latency: [], requestRate: [], errorRate: [] },
        resourceUtilization: null,
      };
    }
  }
}

// ── Service Applications Handler (Coroot-parity Phase 1) ─────────────────────

/** Sanitizes a string for safe inline interpolation into ClickHouse SQL. */
function sanitizeSqlToken(v: string): string {
  return (v || "").replace(/[^a-zA-Z0-9._-]/g, "");
}

/** Map of pod metric name → accumulator field. */
const POD_METRIC_NAMES = [
  "k8s.pod.container.cpu_usage",
  "k8s.pod.container.cpu_request",
  "k8s.pod.container.cpu_limit",
  "k8s.pod.container.memory_usage",
  "k8s.pod.container.memory_request",
  "k8s.pod.container.memory_limit",
  "k8s.pod.ephemeral_storage.used",
  "k8s.pod.ephemeral_storage.capacity",
  "k8s.pod.network.io",
] as const;

/**
 * Detects the application "type" for the contract vocabulary
 * (database|cache|queue|web|proxy|golang|java|node|python|k8s|unknown)
 * from container image + `app.kubernetes.io/name` label + service name.
 */
function detectApplicationType(
  name: string,
  images: string[],
  appLabel: string,
): string {
  const hay = [name, appLabel, ...images].join(" ").toLowerCase();

  if (/postgres|mysql|mariadb|mongo|cassandra|clickhouse|cockroach|elasticsearch|opensearch/.test(hay))
    return "database";
  if (/redis|memcache|valkey|dragonfly/.test(hay)) return "cache";
  if (/kafka|rabbitmq|nats|pulsar|activemq|rocketmq|\bmq\b|broker/.test(hay))
    return "queue";
  if (/nginx|envoy|haproxy|traefik|proxy|ingress/.test(hay)) return "proxy";
  if (/kube-|coredns|etcd|metrics-server|kube-proxy|kubelet|k8s\.gcr|registry\.k8s/.test(hay))
    return "k8s";
  if (/golang|(^|[^a-z])go([^a-z]|$)/.test(hay)) return "golang";
  if (/\bjava\b|openjdk|jre|jdk|tomcat|spring/.test(hay)) return "java";
  if (/node|nodejs/.test(hay)) return "node";
  if (/python|django|flask|gunicorn|uvicorn/.test(hay)) return "python";
  if (/frontend|\bweb\b|\bui\b|httpd|apache/.test(hay)) return "web";

  return "unknown";
}

interface ApplicationRow {
  id: string;
  name: string;
  namespace: string;
  type: string;
  status: "healthy" | "degraded" | "unhealthy" | "unknown";
  // Real filter dimensions (undefined when no real source). cluster/environment
  // from service_map_services (k8s-synced); provider/region from kubernetes_clusters.
  provider?: string;
  region?: string;
  cluster?: string;
  environment?: string;
  instances: { ready: number; total: number };
  restarts: number;
  cpu: { usageMilli: number | null; requestMilli: number | null; limitMilli: number | null };
  memory: { usageMi: number | null; requestMi: number | null; limitMi: number | null };
  disk: { usedMi: number | null; capacityMi: number | null };
  network: { ioBytesPerSec: number | null };
  requestRate: number | null;
  errorRate: number | null;
  latencyP99: number | null;
  upstreams: number | null;
}

/**
 * Get Service Applications Handler — Coroot-parity Phase 1.
 *
 * Joins discovered Kubernetes services (Postgres `kubernetes_services`) to their
 * REAL per-pod resource metrics (ClickHouse `kubernetes_metrics`, resource_type='pod').
 *
 * Service→pod link: name-prefix within the same namespace (the PROVEN link —
 * pod ownerRefs/selectors are unreliable in synced data). A pod matches its
 * most-specific service (longest service name first).
 *
 * RED metrics (requestRate/errorRate/latencyP99) are null by default. When the
 * SERVICEMAP_RED_FROM_TRACES feature flag is enabled (staged rollout), they are
 * computed from existing OTEL SERVER trace spans over the same short window and
 * mapped by trace service_name to the application whose name matches; unmatched
 * services and the flag-OFF path leave RED null (never 0-as-fake). Any resource
 * field with no real metric row for the service's pods is likewise null.
 */
@QueryHandler(GetServiceApplicationsQuery)
export class GetServiceApplicationsHandler
  implements IQueryHandler<GetServiceApplicationsQuery>
{
  private readonly logger = new Logger(GetServiceApplicationsHandler.name);
  private readonly cache = getModuleCache("query");
  /** Short window over which the latest per-pod metric value is taken. */
  private static readonly METRIC_WINDOW_MIN = 10;
  /**
   * Feature flag (staged rollout): when `SERVICEMAP_RED_FROM_TRACES=true`, RED
   * metrics (requestRate/errorRate/latencyP99) are computed per application from
   * existing OTEL trace spans (SERVER kind). Default OFF → RED stays null (no
   * behavior change). Read once at construction from the process env.
   */
  private static readonly RED_FROM_TRACES =
    (process.env.SERVICEMAP_RED_FROM_TRACES || "false").toLowerCase() === "true";

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(query: GetServiceApplicationsQuery) {
    const cacheKey = MetricsCache.buildKey({
      handler: "GetServiceApplications",
      organizationId: query.tenantContext.organizationId,
      workspaceId: query.tenantContext.workspaceId,
      timeBucket: Math.floor(Date.now() / 30000),
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached !== undefined) return cached;
    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(query: GetServiceApplicationsQuery) {
    const { organizationId } = query.tenantContext;
    const now = Date.now();

    // ── 1. Resolve clusters for the org (Postgres) ───────────────────────────
    // Also capture name/provider/region (verified real columns on
    // kubernetes_clusters) so applications can be enriched by cluster name,
    // matching the ServiceNode topology enrichment. No fabrication.
    const clusterRows: Array<{
      id: string;
      name: string | null;
      provider: string | null;
      region: string | null;
    }> = await this.dataSource
      .query(
        `SELECT id, name, provider, region FROM kubernetes_clusters
          WHERE organization_id = $1 AND deleted_at IS NULL`,
        [organizationId],
      )
      .catch((err) => {
        this.logger.error(`Cluster resolution failed: ${err}`);
        return [];
      });
    const clusterIds = clusterRows.map((r) => r.id);
    // Provider/region resolved by cluster name (real kubernetes_clusters cols).
    const clusterByName = new Map<
      string,
      { provider: string | null; region: string | null }
    >();
    for (const c of clusterRows) {
      if (c.name)
        clusterByName.set(c.name, {
          provider: c.provider,
          region: c.region,
        });
    }

    if (clusterIds.length === 0) {
      return {
        applications: [],
        summary: { total: 0, sloViolation: 0, warning: 0, errorsInLogs: 0, ok: 0 },
        generatedAt: new Date(now).toISOString(),
      };
    }

    // ── 2. Load services, pods, deployments (Postgres) in parallel ───────────
    const [servicesRes, podsRes, deploymentsRes] = await Promise.allSettled([
      this.dataSource.query(
        `SELECT s.name, s.namespace, s.type, s.selector, s.labels
           FROM kubernetes_services s
          WHERE s.cluster_id = ANY($1::uuid[])`,
        [clusterIds],
      ),
      // kubernetes_pods is cluster-scoped (no organization_id column); the
      // cluster already belongs to the org, so filtering by cluster_id is correct.
      this.dataSource.query(
        `SELECT p.name, p.phase, p.restart_count, p.containers, p.labels,
                COALESCE(ns.name, '') AS namespace
           FROM kubernetes_pods p
           LEFT JOIN kubernetes_namespaces ns ON ns.id = p.namespace_id
          WHERE p.cluster_id = ANY($1::uuid[])`,
        [clusterIds],
      ),
      this.dataSource.query(
        `SELECT d.name, d.replicas, d.ready_replicas,
                COALESCE(ns.name, '') AS namespace
           FROM kubernetes_deployments d
           LEFT JOIN kubernetes_namespaces ns ON ns.id = d.namespace_id
          WHERE d.cluster_id = ANY($1::uuid[])`,
        [clusterIds],
      ),
    ]);

    const services: any[] =
      servicesRes.status === "fulfilled" ? servicesRes.value : [];
    const pods: any[] = podsRes.status === "fulfilled" ? podsRes.value : [];
    const deployments: any[] =
      deploymentsRes.status === "fulfilled" ? deploymentsRes.value : [];
    if (servicesRes.status === "rejected")
      this.logger.error(`Service query failed: ${servicesRes.reason}`);
    if (podsRes.status === "rejected")
      this.logger.error(`Pod query failed: ${podsRes.reason}`);
    if (deploymentsRes.status === "rejected")
      this.logger.error(`Deployment query failed: ${deploymentsRes.reason}`);

    // ── 2b. Outgoing dependency (upstream) counts per service (Postgres) ─────
    // Real source: service_map_dependencies (populated from k8s Ingress→backend
    // rules by SyncK8sServices). ServiceMap service name = "<name>.<namespace>".
    // Apps with a discovered dependency get a real count; apps with none stay
    // null ("—"), never a fabricated 0.
    const upstreamCountByName = new Map<string, number>();
    try {
      const depRows: Array<{ src_name: string; upstream_count: string | number }> =
        await this.dataSource.query(
          `SELECT s.name AS src_name,
                  COUNT(DISTINCT d.target_service_id) AS upstream_count
             FROM service_map_dependencies d
             JOIN service_map_services s ON s.id = d.source_service_id
            WHERE d.organization_id = $1
              AND d.deleted_at IS NULL
              AND s.deleted_at IS NULL
            GROUP BY s.name`,
          [organizationId],
        );
      for (const r of depRows)
        upstreamCountByName.set(r.src_name, Number(r.upstream_count) || 0);
    } catch (err) {
      this.logger.error(`Upstream dependency count query failed: ${err}`);
    }

    // ── 2c. Catalog cluster/environment per service (Postgres) ───────────────
    // Real source: service_map_services (k8s-synced by SyncK8sServices, which
    // stamps metadata.clusterName and environment=cluster_name). Keyed by
    // "<namespace>/<name>" (lowercased). Used to enrich each application with
    // cluster + environment; provider/region derive from the cluster name.
    // Missing catalog entries leave these fields undefined (no fabrication).
    const catalogByKey = new Map<
      string,
      { cluster?: string; environment?: string }
    >();
    try {
      const catalogRows: Array<{
        name: string;
        namespace: string | null;
        environment: string | null;
        metadata: Record<string, unknown> | null;
      }> = await this.dataSource.query(
        `SELECT name, namespace, environment, metadata
           FROM service_map_services
          WHERE organization_id = $1 AND deleted_at IS NULL`,
        [organizationId],
      );
      for (const c of catalogRows) {
        const meta = (c.metadata as Record<string, unknown>) || {};
        const clusterName =
          typeof meta.clusterName === "string" && meta.clusterName
            ? meta.clusterName
            : undefined;
        const key = `${(c.namespace ?? "").toLowerCase()}/${(c.name ?? "").toLowerCase()}`;
        catalogByKey.set(key, {
          cluster: clusterName,
          environment: c.environment || undefined,
        });
      }
    } catch (err) {
      this.logger.error(`Service catalog cluster/env query failed: ${err}`);
    }

    // ── 3. Real per-pod usage metrics (ClickHouse) ───────────────────────────
    // Latest value per (pod, namespace, metric) over a short window.
    // Keyed "<namespace>|<podName>" → { metric_name: value }.
    const podMetrics = new Map<string, Record<string, number>>();
    try {
      const clusterIdList = clusterIds
        .map((c) => `'${sanitizeSqlToken(c)}'`)
        .join(", ");
      const metricsTable = this.clickhouse.qualifyTable("kubernetes_metrics");
      const metricNameList = POD_METRIC_NAMES.map((m) => `'${m}'`).join(", ");
      const windowMin = GetServiceApplicationsHandler.METRIC_WINDOW_MIN;

      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                     AS pod_name,
            namespace,
            metric_name,
            argMax(value, timestamp)          AS latest_value
          FROM ${metricsTable}
          WHERE cluster_id IN (${clusterIdList})
            AND organization_id = {organizationId:String}
            AND resource_type = 'pod'
            AND resource_name != ''
            AND metric_name IN (${metricNameList})
            AND timestamp >= now64(3) - INTERVAL ${windowMin} MINUTE
          GROUP BY pod_name, namespace, metric_name
        `,
        query_params: { organizationId },
        format: "JSONEachRow",
        clickhouse_settings: { max_execution_time: 20 },
      });
      const rows = (await result.json()) as Array<{
        pod_name: string;
        namespace: string;
        metric_name: string;
        latest_value: string | number;
      }>;
      for (const r of rows) {
        const key = `${r.namespace}|${r.pod_name}`;
        const entry = podMetrics.get(key) ?? {};
        entry[r.metric_name] = Number(r.latest_value) || 0;
        podMetrics.set(key, entry);
      }
      this.logger.debug(
        `Pod metrics: ${rows.length} row(s) across ${podMetrics.size} pod(s)`,
      );
    } catch (err) {
      this.logger.error(`Pod metrics query failed: ${err}`);
    }

    // ── 3b. RED metrics per traced service (ClickHouse traces) — flag-gated ──
    // Staged rollout behind SERVICEMAP_RED_FROM_TRACES. When OFF, this map stays
    // empty and every application keeps requestRate/errorRate/latencyP99 = null
    // (unchanged behavior). When ON, compute RED over SERVER spans in the same
    // 10-minute window the pod metrics use. Keyed by trace service_name; mapped
    // to an application row only when its name matches (never fabricated).
    const redByService = new Map<
      string,
      { requestRate: number; errorRate: number; latencyP99: number }
    >();
    if (GetServiceApplicationsHandler.RED_FROM_TRACES) {
      try {
        const tracesTable = this.clickhouse.qualifyTable("traces");
        const windowMin = GetServiceApplicationsHandler.METRIC_WINDOW_MIN;
        const windowSeconds = windowMin * 60;
        const result = await this.clickhouse.getClient().query({
          query: `
            SELECT
              service_name,
              count()                                            AS server_count,
              countIf(
                status_code = 'ERROR'
                OR toInt32OrZero(span_attributes['http.status_code']) >= 500
              )                                                  AS error_count,
              quantile(0.99)(duration_ns)                        AS p99_ns
            FROM ${tracesTable}
            WHERE organization_id = {organizationId:String}
              AND span_kind = 'SERVER'
              AND service_name != ''
              AND timestamp >= now64(3) - INTERVAL ${windowMin} MINUTE
            GROUP BY service_name
          `,
          query_params: { organizationId },
          format: "JSONEachRow",
          clickhouse_settings: { max_execution_time: 20 },
        });
        const rows = (await result.json()) as Array<{
          service_name: string;
          server_count: string | number;
          error_count: string | number;
          p99_ns: string | number;
        }>;
        for (const r of rows) {
          const count = Number(r.server_count) || 0;
          if (count === 0) continue;
          const errors = Number(r.error_count) || 0;
          const p99Ns = Number(r.p99_ns) || 0;
          redByService.set(r.service_name, {
            requestRate: Math.round((count / windowSeconds) * 100) / 100, // req/s
            errorRate: Math.round((errors / count) * 10000) / 100, // percent
            latencyP99: Math.round((p99Ns / 1e6) * 100) / 100, // ms
          });
        }
        this.logger.debug(
          `RED from traces: ${rows.length} service(s) over ${windowMin}m window`,
        );
      } catch (err) {
        this.logger.error(`RED-from-traces query failed: ${err}`);
      }
    }

    // ── 4. Index deployments per ns/name for replica counts ──────────────────
    const deploymentByKey = new Map<string, { replicas: number; ready: number }>();
    for (const d of deployments) {
      deploymentByKey.set(`${d.namespace}/${d.name}`, {
        replicas: Number(d.replicas ?? 0),
        ready: Number(d.ready_replicas ?? 0),
      });
    }

    // ── 5. Index services per namespace, longest-name first (specific wins) ──
    const servicesByNs = new Map<string, any[]>();
    for (const s of services) {
      const arr = servicesByNs.get(s.namespace) ?? [];
      arr.push(s);
      servicesByNs.set(s.namespace, arr);
    }
    for (const arr of servicesByNs.values())
      arr.sort((a, b) => (b.name as string).length - (a.name as string).length);

    // ── 6. Match each pod to its most-specific service (name-prefix) ─────────
    // Optional selector⊆pod.labels refinement when a selector exists.
    const podsByService = new Map<string, any[]>(); // "ns/svcName" → pods
    for (const p of pods) {
      const candidates = servicesByNs.get(p.namespace) ?? [];
      const podLabels: Record<string, string> =
        p.labels && typeof p.labels === "object" ? p.labels : {};
      const match = candidates.find((svc) => {
        const nameHit =
          p.name === svc.name || (p.name as string).startsWith(`${svc.name}-`);
        if (!nameHit) return false;
        const selector: Record<string, string> =
          svc.selector && typeof svc.selector === "object" ? svc.selector : {};
        const selectorKeys = Object.keys(selector);
        if (selectorKeys.length === 0) return true; // name-prefix is primary
        return selectorKeys.every((k) => podLabels[k] === selector[k]);
      });
      if (!match) continue;
      const key = `${match.namespace}/${match.name}`;
      const arr = podsByService.get(key) ?? [];
      arr.push(p);
      podsByService.set(key, arr);
    }

    // ── 7. Build application rows ─────────────────────────────────────────────
    const applications: ApplicationRow[] = services.map((svc): ApplicationRow => {
      const key = `${svc.namespace}/${svc.name}`;
      const matchedPods = podsByService.get(key) ?? [];

      // Aggregate real metrics across matched pods; track presence for null.
      const acc: Record<string, { sum: number; found: boolean }> = {};
      for (const m of POD_METRIC_NAMES) acc[m] = { sum: 0, found: false };

      const images: string[] = [];
      let readyCount = 0;
      let restarts = 0;
      for (const p of matchedPods) {
        restarts += Number(p.restart_count ?? 0);
        const phase = String(p.phase || "").toLowerCase();
        const containers: any[] = Array.isArray(p.containers) ? p.containers : [];
        const allReady =
          containers.length > 0 &&
          containers.every((c) => c?.ready === true || c?.ready === undefined);
        if (phase === "running" && (containers.length === 0 || allReady))
          readyCount += 1;
        for (const c of containers) if (c?.image) images.push(String(c.image));

        const pm = podMetrics.get(`${p.namespace}|${p.name}`);
        if (!pm) continue;
        for (const m of POD_METRIC_NAMES) {
          if (pm[m] !== undefined) {
            acc[m].sum += pm[m];
            acc[m].found = true;
          }
        }
      }

      const orNull = (a: { sum: number; found: boolean }): number | null =>
        a.found ? a.sum : null;
      const cpuMilli = (a: { sum: number; found: boolean }): number | null =>
        a.found ? Math.round(a.sum * 1000) : null; // cores → millicores
      const memMi = (a: { sum: number; found: boolean }): number | null =>
        a.found ? Math.round(bytesToMi(a.sum) * 100) / 100 : null; // bytes → Mi

      // instances.total: deployment replicas if a same-named deployment exists,
      // else the matched pod count.
      const dep = deploymentByKey.get(key);
      const total = dep ? dep.replicas : matchedPods.length;
      const ready = matchedPods.length > 0 ? readyCount : dep ? dep.ready : 0;

      let status: ApplicationRow["status"];
      if (total === 0 && matchedPods.length === 0) status = "unknown";
      else if (ready >= total && ready > 0) status = "healthy";
      else if (ready > 0) status = "degraded";
      else status = "unhealthy";

      const appLabel =
        (svc.labels && typeof svc.labels === "object"
          ? svc.labels["app.kubernetes.io/name"]
          : "") || "";

      // Cluster/provider/region/environment from real catalog + cluster tables.
      // Undefined when no real value exists (never fabricated).
      const catalogMeta = catalogByKey.get(
        `${String(svc.namespace).toLowerCase()}/${String(svc.name).toLowerCase()}`,
      );
      const clusterName = catalogMeta?.cluster || undefined;
      const clusterGeo = clusterName ? clusterByName.get(clusterName) : undefined;

      return {
        id: `${svc.namespace}/${svc.name}`,
        name: svc.name,
        namespace: svc.namespace,
        type: detectApplicationType(svc.name, images, appLabel),
        status,
        cluster: clusterName,
        provider: clusterGeo?.provider || undefined,
        region: clusterGeo?.region || undefined,
        environment: catalogMeta?.environment || undefined,
        instances: { ready, total },
        restarts,
        cpu: {
          usageMilli: cpuMilli(acc["k8s.pod.container.cpu_usage"]),
          requestMilli: cpuMilli(acc["k8s.pod.container.cpu_request"]),
          limitMilli: cpuMilli(acc["k8s.pod.container.cpu_limit"]),
        },
        memory: {
          usageMi: memMi(acc["k8s.pod.container.memory_usage"]),
          requestMi: memMi(acc["k8s.pod.container.memory_request"]),
          limitMi: memMi(acc["k8s.pod.container.memory_limit"]),
        },
        // disk/network from REAL per-pod metrics the TFO agent emits at pod
        // granularity: k8s.pod.ephemeral_storage.used/.capacity (bytes) and
        // k8s.pod.network.io (bytes/sec). Aggregated across the app's matched
        // pods via the same latest-value-per-pod path as cpu/memory. Any field
        // stays null when no metric row exists for the app's pods (never 0-fake).
        disk: {
          usedMi: memMi(acc["k8s.pod.ephemeral_storage.used"]),
          capacityMi: memMi(acc["k8s.pod.ephemeral_storage.capacity"]),
        },
        network: {
          ioBytesPerSec: (() => {
            const v = orNull(acc["k8s.pod.network.io"]);
            return v === null ? null : Math.round(v * 100) / 100;
          })(),
        }, // network.io is stored as a rate (bytes/sec) — used as-is (see trends handler)
        // RED metrics — flag-gated (SERVICEMAP_RED_FROM_TRACES). Computed from
        // SERVER trace spans keyed by service_name; only set when a traced
        // service name matches this application's name. Null when the flag is
        // OFF or no trace row exists for this service (never 0-as-fake).
        requestRate: redByService.get(svc.name)?.requestRate ?? null,
        errorRate: redByService.get(svc.name)?.errorRate ?? null,
        latencyP99: redByService.get(svc.name)?.latencyP99 ?? null,
        // Upstreams = distinct outgoing service dependencies (Ingress→backend),
        // from service_map_dependencies. Null when this service has no discovered
        // dependency edge (never a fabricated 0).
        upstreams: upstreamCountByName.get(`${svc.name}.${svc.namespace}`) ?? null,
      };
    });

    applications.sort((a, b) =>
      a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
    );

    // ── 8. Summary ────────────────────────────────────────────────────────────
    // Phase 1 has no SLO / log-error source joined here, so those buckets are 0.
    const summary = {
      total: applications.length,
      sloViolation: 0,
      warning: applications.filter((a) => a.status === "degraded").length,
      errorsInLogs: 0,
      ok: applications.filter((a) => a.status === "healthy").length,
    };

    return {
      applications,
      summary,
      generatedAt: new Date(now).toISOString(),
    };
  }
}

// ── Service Application Trends Handler ───────────────────────────────────────

/** Metrics feeding the per-application resource time-series. */
const TREND_METRIC_NAMES = [
  "k8s.pod.container.cpu_usage", // cores  → ×1000 = milliCores
  "k8s.pod.container.memory_usage", // bytes  → /1048576 = Mi
  "k8s.pod.ephemeral_storage.used", // bytes  → /1048576 = Mi
  "k8s.pod.network.io", // bytes/sec (stored as a rate) → used as-is
] as const;

type TrendSeries = [number, number][];

interface ApplicationTrendsResult {
  cpu: TrendSeries; // [tsMs, milliCores]
  memory: TrendSeries; // [tsMs, Mi]
  disk: TrendSeries; // [tsMs, Mi]
  network: TrendSeries; // [tsMs, bytesPerSec]
}

/**
 * Get Service Application Trends Handler.
 *
 * Returns REAL per-application resource time-series (cpu / memory / disk /
 * network), time-bucketed and summed across the application's pods, from
 * ClickHouse `kubernetes_metrics` (resource_type='pod'). Empty arrays where no
 * real data exists for a metric — never fabricated.
 *
 * Pod resolution reuses the applications handler's PROVEN link: name-prefix
 * within the namespace, most-specific service wins (pod.name === svc.name ||
 * pod.name.startsWith(`${svc.name}-`)).
 *
 * Timezone: the bucket start is emitted directly from SQL as UTC epoch millis
 * via `toUnixTimestamp64Milli(toStartOfInterval(...))`, so the tz-less-string →
 * local-Date shift (Asia/Jakarta +7, hit on MET10005) cannot occur.
 */
@QueryHandler(GetServiceApplicationTrendsQuery)
export class GetServiceApplicationTrendsHandler
  implements IQueryHandler<GetServiceApplicationTrendsQuery>
{
  private readonly logger = new Logger(GetServiceApplicationTrendsHandler.name);
  private readonly cache = getModuleCache("query");
  /** Target ~60 buckets across the window; floor on the per-bucket seconds. */
  private static readonly TARGET_BUCKETS = 60;
  private static readonly MIN_STEP_SEC = 15;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(
    query: GetServiceApplicationTrendsQuery,
  ): Promise<ApplicationTrendsResult> {
    const empty: ApplicationTrendsResult = {
      cpu: [],
      memory: [],
      disk: [],
      network: [],
    };

    const name = sanitizeSqlToken(query.name);
    const namespace = sanitizeSqlToken(query.namespace);
    const { organizationId } = query.tenantContext;
    if (!name || !namespace || !organizationId) return empty;

    // Validate + normalize the time window.
    const fromMs = Date.parse(query.from);
    const toMs = Date.parse(query.to);
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs)
      return empty;
    const fromIso = new Date(fromMs).toISOString();
    const toIso = new Date(toMs).toISOString();

    const stepSec = Math.max(
      GetServiceApplicationTrendsHandler.MIN_STEP_SEC,
      Math.floor(
        (toMs - fromMs) /
          1000 /
          GetServiceApplicationTrendsHandler.TARGET_BUCKETS,
      ),
    );

    const cacheKey = MetricsCache.buildKey({
      handler: "GetServiceApplicationTrends",
      organizationId,
      workspaceId: query.tenantContext.workspaceId,
      name,
      namespace,
      fromBucket: Math.floor(fromMs / (stepSec * 1000)),
      toBucket: Math.floor(toMs / (stepSec * 1000)),
    });
    const cached = this.cache.get<ApplicationTrendsResult>(cacheKey);
    if (cached !== undefined) return cached;

    // ── 1. Resolve cluster IDs for the org (Postgres) ────────────────────────
    const clusterRows: Array<{ id: string }> = await this.dataSource
      .query(
        `SELECT id FROM kubernetes_clusters
          WHERE organization_id = $1 AND deleted_at IS NULL`,
        [organizationId],
      )
      .catch((err) => {
        this.logger.error(`Cluster resolution failed: ${err}`);
        return [];
      });
    const clusterIds = clusterRows.map((r) => r.id);
    if (clusterIds.length === 0) return empty;

    // ── 2. Resolve the target app's pod names (name-prefix, most-specific) ────
    const [servicesRes, podsRes] = await Promise.allSettled([
      this.dataSource.query(
        `SELECT s.name FROM kubernetes_services s
          WHERE s.cluster_id = ANY($1::uuid[]) AND s.namespace = $2`,
        [clusterIds, query.namespace],
      ),
      this.dataSource.query(
        `SELECT p.name
           FROM kubernetes_pods p
           LEFT JOIN kubernetes_namespaces ns ON ns.id = p.namespace_id
          WHERE p.cluster_id = ANY($1::uuid[]) AND COALESCE(ns.name, '') = $2`,
        [clusterIds, query.namespace],
      ),
    ]);
    if (servicesRes.status === "rejected")
      this.logger.error(`Service query failed: ${servicesRes.reason}`);
    if (podsRes.status === "rejected")
      this.logger.error(`Pod query failed: ${podsRes.reason}`);
    const nsServices: Array<{ name: string }> =
      servicesRes.status === "fulfilled" ? servicesRes.value : [];
    const nsPods: Array<{ name: string }> =
      podsRes.status === "fulfilled" ? podsRes.value : [];

    // Longest service name first → most-specific service wins the pod.
    const serviceNames = nsServices
      .map((s) => s.name)
      .sort((a, b) => b.length - a.length);
    const targetPods = nsPods
      .map((p) => p.name)
      .filter((podName) => {
        const match = serviceNames.find(
          (svc) => podName === svc || podName.startsWith(`${svc}-`),
        );
        return match === query.name;
      });

    if (targetPods.length === 0) {
      this.cache.set(cacheKey, empty);
      return empty;
    }

    // ── 3. Bucketed time-series from ClickHouse ──────────────────────────────
    // Two-level aggregation: avg per (bucket, pod) then sum across pods, so
    // multiple samples per pod in a bucket don't inflate the cross-pod sum.
    // Bucket start emitted as UTC epoch millis directly (no tz shift).
    const metricsTable = this.clickhouse.qualifyTable("kubernetes_metrics");
    const clusterIdList = clusterIds
      .map((c) => `'${sanitizeSqlToken(c)}'`)
      .join(", ");
    const metricNameList = TREND_METRIC_NAMES.map((m) => `'${m}'`).join(", ");
    const podList = targetPods
      .map((p) => `'${sanitizeSqlToken(p)}'`)
      .join(", ");

    const buckets = new Map<
      string,
      Map<number, number>
    >(); // metric_name → (tsMs → summed value)
    for (const m of TREND_METRIC_NAMES) buckets.set(m, new Map());

    try {
      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT
            toUnixTimestamp(bucket) * 1000   AS ts_ms,
            metric_name,
            sum(pod_val)                     AS total
          FROM (
            SELECT
              toStartOfInterval(timestamp, INTERVAL ${stepSec} SECOND) AS bucket,
              metric_name,
              resource_name                                            AS pod,
              avg(value)                                               AS pod_val
            FROM ${metricsTable}
            WHERE cluster_id IN (${clusterIdList})
              AND organization_id = {organizationId:String}
              AND resource_type = 'pod'
              AND namespace = {namespace:String}
              AND resource_name IN (${podList})
              AND metric_name IN (${metricNameList})
              AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
              AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
            GROUP BY bucket, metric_name, pod
          )
          GROUP BY ts_ms, metric_name
          ORDER BY ts_ms
        `,
        query_params: {
          organizationId,
          namespace: query.namespace,
          from: fromIso,
          to: toIso,
        },
        format: "JSONEachRow",
        clickhouse_settings: { max_execution_time: 20 },
      });
      const rows = (await result.json()) as Array<{
        ts_ms: string | number;
        metric_name: string;
        total: string | number;
      }>;
      for (const r of rows) {
        const series = buckets.get(r.metric_name);
        if (!series) continue;
        series.set(Number(r.ts_ms), Number(r.total) || 0);
      }
    } catch (err) {
      this.logger.error(`Application trends query failed: ${err}`);
      return empty; // no fabricated data on failure
    }

    // ── 4. Build ordered series + unit conversions ───────────────────────────
    const toSorted = (
      series: Map<number, number>,
      convert: (v: number) => number,
    ): TrendSeries =>
      [...series.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([ts, v]) => [ts, convert(v)] as [number, number]);

    const round2 = (v: number): number => Math.round(v * 100) / 100;

    const out: ApplicationTrendsResult = {
      cpu: toSorted(buckets.get("k8s.pod.container.cpu_usage")!, (v) =>
        round2(v * 1000),
      ), // cores → milliCores
      memory: toSorted(buckets.get("k8s.pod.container.memory_usage")!, (v) =>
        round2(bytesToMi(v)),
      ), // bytes → Mi
      disk: toSorted(buckets.get("k8s.pod.ephemeral_storage.used")!, (v) =>
        round2(bytesToMi(v)),
      ), // bytes → Mi
      network: toSorted(buckets.get("k8s.pod.network.io")!, (v) => round2(v)), // bytes/sec as-is
    };

    this.cache.set(cacheKey, out);
    return out;
  }
}
