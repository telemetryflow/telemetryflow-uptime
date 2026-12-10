import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  ITracesRepository,
  Span,
  TraceQueryFilter,
  TraceQueryResult,
  ServiceMapNode,
  ServiceMapEdge,
} from "../../domain/repositories";

@Injectable()
export class TracesClickHouseRepository implements ITracesRepository {
  private readonly logger = new Logger(TracesClickHouseRepository.name);
  private readonly cache = getModuleCache("telemetry-traces");

  constructor(private readonly clickhouse: ClickHouseService) {}

  /** Qualify a table name with the configured database prefix */
  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async ingest(spans: Span[]): Promise<void> {
    if (spans.length === 0) return;

    const records = spans.map((span) => ({
      timestamp: span.timestamp.toISOString(),
      trace_id: span.traceId,
      span_id: span.spanId,
      parent_span_id: span.parentSpanId || "",
      span_name: span.spanName,
      span_kind: span.spanKind,
      service_name: span.serviceName,
      organization_id: span.organizationId,
      workspace_id: span.workspaceId || null,
      tenant_id: span.tenantId || null,
      status_code: span.statusCode,
      status_message: span.statusMessage || "",
      duration_ns: span.durationNs,
      resource_attributes: span.resourceAttributes,
      span_attributes: span.spanAttributes,
      events: span.events.map((e) => JSON.stringify(e)),
    }));

    await this.clickhouse.insertTraces(
      records as import("@/shared/clickhouse/clickhouse.service").TraceRecord[],
    );
  }

  async query(
    filter: TraceQueryFilter,
    limit = TELEMETRYFLOW_SOFT_LIMIT,
    offset = 0,
  ): Promise<TraceQueryResult> {
    const cacheKey = MetricsCache.buildKey({
      method: "query",
      filter,
      limit,
      offset,
    });

    const cached = this.cache.get<TraceQueryResult>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    let query = `
      SELECT
        timestamp,
        trace_id as traceId,
        span_id as spanId,
        parent_span_id as parentSpanId,
        span_name as spanName,
        span_kind as spanKind,
        service_name as serviceName,
        status_code as statusCode,
        status_message as statusMessage,
        duration_ns as durationNs,
        resource_attributes as resourceAttributes,
        span_attributes as spanAttributes,
        events,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("traces")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;

    const params: Record<string, unknown> = {
      organizationId: filter.organizationId,
      from: filter.from.toISOString(),
      to: filter.to.toISOString(),
    };

    if (filter.traceId) {
      query += ` AND trace_id = {traceId:String}`;
      params.traceId = filter.traceId;
    }

    if (filter.serviceName) {
      query += ` AND service_name = {serviceName:String}`;
      params.serviceName = filter.serviceName;
    }

    if (filter.spanName) {
      query += ` AND span_name = {spanName:String}`;
      params.spanName = filter.spanName;
    }

    if (filter.statusCode) {
      query += ` AND status_code = {statusCode:String}`;
      params.statusCode = filter.statusCode;
    }

    if (filter.minDurationMs !== undefined) {
      query += ` AND duration_ns >= {minDurationNs:UInt64}`;
      params.minDurationNs = filter.minDurationMs * 1000000;
    }

    if (filter.maxDurationMs !== undefined) {
      query += ` AND duration_ns <= {maxDurationNs:UInt64}`;
      params.maxDurationNs = filter.maxDurationMs * 1000000;
    }

    if (filter.workspaceId) {
      query += ` AND workspace_id = {workspaceId:String}`;
      params.workspaceId = filter.workspaceId;
    }

    if (filter.tenantId) {
      query += ` AND tenant_id = {tenantId:String}`;
      params.tenantId = filter.tenantId;
    }

    query += ` ORDER BY timestamp DESC LIMIT {limit:UInt32} OFFSET {offset:UInt32}`;
    params.limit = limit;
    params.offset = offset;

    const result = await client.query({
      query,
      query_params: params,
      format: "JSONEachRow",
    });
    const traces = (await result.json()) as Span[];

    const queryResult: TraceQueryResult = {
      traces,
      total: traces.length,
    };
    this.cache.set(cacheKey, queryResult);
    return queryResult;
  }

  async getTrace(traceId: string, organizationId: string): Promise<Span[]> {
    const client = this.clickhouse.getClient();

    const query = `
      SELECT
        timestamp,
        trace_id as traceId,
        span_id as spanId,
        parent_span_id as parentSpanId,
        span_name as spanName,
        span_kind as spanKind,
        service_name as serviceName,
        status_code as statusCode,
        status_message as statusMessage,
        duration_ns as durationNs,
        resource_attributes as resourceAttributes,
        span_attributes as spanAttributes,
        events,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("traces")}
      WHERE organization_id = {organizationId:String}
        AND trace_id = {traceId:String}
      ORDER BY timestamp ASC
    `;

    const result = await client.query({
      query,
      query_params: { organizationId, traceId },
      format: "JSONEachRow",
    });

    return (await result.json()) as Span[];
  }

  async getServiceMap(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<{ nodes: ServiceMapNode[]; edges: ServiceMapEdge[] }> {
    const cacheKey = MetricsCache.buildKey({
      method: "getServiceMap",
      organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
    });

    const cached = this.cache.get<{ nodes: ServiceMapNode[]; edges: ServiceMapEdge[] }>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    // Get nodes (services)
    const nodesQuery = `
      SELECT
        service_name as serviceName,
        count() as spanCount,
        countIf(status_code = 'ERROR') as errorCount,
        avg(duration_ns / 1000000) as avgDurationMs
      FROM ${this.q("traces")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY service_name
    `;

    const nodesResult = await client.query({
      query: nodesQuery,
      query_params: {
        organizationId,
        from: from.toISOString(),
        to: to.toISOString(),
      },
      format: "JSONEachRow",
    });
    const nodes = (await nodesResult.json()) as ServiceMapNode[];

    // Get edges (service-to-service calls)
    const edgesQuery = `
      SELECT
        t1.service_name as source,
        t2.service_name as target,
        count() as callCount,
        countIf(t2.status_code = 'ERROR') as errorCount,
        avg(t2.duration_ns / 1000000) as avgDurationMs
      FROM ${this.q("traces")} t1
      INNER JOIN ${this.q("traces")} t2
        ON t1.trace_id = t2.trace_id
        AND t1.span_id = t2.parent_span_id
        AND t1.organization_id = t2.organization_id
      WHERE t1.organization_id = {organizationId:String}
        AND t1.timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND t1.timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND t1.service_name != t2.service_name
      GROUP BY t1.service_name, t2.service_name
    `;

    const edgesResult = await client.query({
      query: edgesQuery,
      query_params: {
        organizationId,
        from: from.toISOString(),
        to: to.toISOString(),
      },
      format: "JSONEachRow",
    });
    const edges = (await edgesResult.json()) as ServiceMapEdge[];

    const serviceMapResult = { nodes, edges };
    this.cache.set(cacheKey, serviceMapResult);
    return serviceMapResult;
  }

  async getServiceNames(organizationId: string): Promise<string[]> {
    const client = this.clickhouse.getClient();

    const query = `
      SELECT DISTINCT service_name
      FROM ${this.q("traces")}
      WHERE organization_id = {organizationId:String}
      ORDER BY service_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const result = await client.query({
      query,
      query_params: { organizationId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{ service_name: string }>;
    return rows.map((r) => r.service_name);
  }

  async getOperations(
    serviceName: string,
    organizationId: string,
  ): Promise<string[]> {
    const cacheKey = MetricsCache.buildKey({
      method: "getOperations",
      serviceName,
      organizationId,
    });

    const cached = this.cache.get<string[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    const query = `
      SELECT DISTINCT span_name
      FROM ${this.q("traces")}
      WHERE organization_id = {organizationId:String}
        AND service_name = {serviceName:String}
      ORDER BY span_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const result = await client.query({
      query,
      query_params: { organizationId, serviceName },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{ span_name: string }>;
    const operations = rows.map((r) => r.span_name);
    this.cache.set(cacheKey, operations);
    return operations;
  }

  async getLatencyStats(
    filter: TraceQueryFilter,
  ): Promise<{ p50: number; p95: number; p99: number; avg: number }> {
    const cacheKey = MetricsCache.buildKey({
      method: "getLatencyStats",
      filter,
    });

    const cached = this.cache.get<{ p50: number; p95: number; p99: number; avg: number }>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    let query = `
      SELECT
        quantile(0.5)(duration_ns / 1000000) as p50,
        quantile(0.95)(duration_ns / 1000000) as p95,
        quantile(0.99)(duration_ns / 1000000) as p99,
        avg(duration_ns / 1000000) as avg
      FROM ${this.q("traces")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;

    const params: Record<string, unknown> = {
      organizationId: filter.organizationId,
      from: filter.from.toISOString(),
      to: filter.to.toISOString(),
    };

    if (filter.serviceName) {
      query += ` AND service_name = {serviceName:String}`;
      params.serviceName = filter.serviceName;
    }

    if (filter.spanName) {
      query += ` AND span_name = {spanName:String}`;
      params.spanName = filter.spanName;
    }

    const result = await client.query({
      query,
      query_params: params,
      format: "JSONEachRow",
    });
    const [stats] = (await result.json()) as Array<{
      p50: number;
      p95: number;
      p99: number;
      avg: number;
    }>;

    const latencyStats = stats || { p50: 0, p95: 0, p99: 0, avg: 0 };
    this.cache.set(cacheKey, latencyStats);
    return latencyStats;
  }

  async getServicesOverview(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<Array<{
    service: string;
    requests: number;
    errors: number;
    errorRate: number;
    p50: number;
    p75: number;
    p90: number;
    p95: number;
    p99: number;
    avg: number;
  }>> {
    const cacheKey = MetricsCache.buildKey({
      method: "getServicesOverview",
      organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
    });

    const cached = this.cache.get<any[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    const query = `
      SELECT
        service_name AS service,
        count() AS requests,
        countIf(status_code = 'ERROR') AS errors,
        round(countIf(status_code = 'ERROR') * 100.0 / count(), 2) AS errorRate,
        round(quantile(0.5)(duration_ns) / 1000000, 2) AS p50,
        round(quantile(0.75)(duration_ns) / 1000000, 2) AS p75,
        round(quantile(0.9)(duration_ns) / 1000000, 2) AS p90,
        round(quantile(0.95)(duration_ns) / 1000000, 2) AS p95,
        round(quantile(0.99)(duration_ns) / 1000000, 2) AS p99,
        round(avg(duration_ns) / 1000000, 2) AS avg
      FROM ${this.q("traces")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY service_name
      ORDER BY requests DESC
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const result = await client.query({
      query,
      query_params: {
        organizationId,
        from: from.toISOString(),
        to: to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    this.cache.set(cacheKey, rows);
    return rows;
  }
}
