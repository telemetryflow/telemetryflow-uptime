export interface Span {
  timestamp: Date;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  spanName: string;
  spanKind: string;
  serviceName: string;
  statusCode: string;
  statusMessage?: string;
  durationNs: number;
  resourceAttributes: Record<string, string>;
  spanAttributes: Record<string, string>;
  events: Record<string, unknown>[];
  links: Record<string, unknown>[];
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface TraceQueryFilter {
  traceId?: string;
  serviceName?: string;
  spanName?: string;
  statusCode?: string;
  minDurationMs?: number;
  maxDurationMs?: number;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  from: Date;
  to: Date;
}

export interface TraceQueryResult {
  traces: Span[];
  total: number;
}

export interface ServiceMapNode {
  serviceName: string;
  spanCount: number;
  errorCount: number;
  avgDurationMs: number;
}

export interface ServiceMapEdge {
  source: string;
  target: string;
  callCount: number;
  errorCount: number;
  avgDurationMs: number;
}

export interface ITracesRepository {
  ingest(spans: Span[]): Promise<void>;
  query(
    filter: TraceQueryFilter,
    limit?: number,
    offset?: number,
  ): Promise<TraceQueryResult>;
  getTrace(traceId: string, organizationId: string): Promise<Span[]>;
  getServiceMap(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<{ nodes: ServiceMapNode[]; edges: ServiceMapEdge[] }>;
  getServiceNames(organizationId: string): Promise<string[]>;
  getOperations(serviceName: string, organizationId: string): Promise<string[]>;
  getLatencyStats(
    filter: TraceQueryFilter,
  ): Promise<{ p50: number; p95: number; p99: number; avg: number }>;
}

export const TRACES_REPOSITORY = "ITracesRepository";
