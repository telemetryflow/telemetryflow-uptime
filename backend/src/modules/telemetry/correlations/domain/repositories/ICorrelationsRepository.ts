export interface SignalCorrelation {
  timestamp: Date;
  correlationId: string;
  traceId?: string;
  spanId?: string;
  logId?: string;
  metricName?: string;
  serviceName: string;
  correlationType: "trace_log" | "trace_metric" | "log_metric" | "all";
  labels: Record<string, string>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface CorrelationQueryFilter {
  traceId?: string;
  serviceName?: string;
  correlationType?: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  from: Date;
  to: Date;
}

export interface CorrelationQueryResult {
  correlations: SignalCorrelation[];
  total: number;
}

export interface TimelineEntry {
  timestamp: Date;
  type: "trace" | "log" | "metric";
  id: string;
  serviceName: string;
  summary: string;
  data: Record<string, unknown>;
}

export interface ICorrelationsRepository {
  query(
    filter: CorrelationQueryFilter,
    limit?: number,
  ): Promise<CorrelationQueryResult>;
  getForTrace(
    traceId: string,
    organizationId: string,
  ): Promise<SignalCorrelation[]>;
  getUnifiedTimeline(
    serviceName: string,
    organizationId: string,
    from: Date,
    to: Date,
    limit?: number,
  ): Promise<TimelineEntry[]>;
}

export const CORRELATIONS_REPOSITORY = "ICorrelationsRepository";
