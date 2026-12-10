export interface LogEntry {
  timestamp: Date;
  observedTimestamp?: Date;
  traceId?: string;
  spanId?: string;
  severityText: string;
  severityNumber: number;
  serviceName: string;
  body: string;
  resourceAttributes: Record<string, string>;
  logAttributes: Record<string, string>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface LogQueryFilter {
  serviceName?: string;
  severityText?: string;
  severityNumber?: number;
  traceId?: string;
  query?: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  from: Date;
  to: Date;
}

export interface LogQueryResult {
  logs: LogEntry[];
  total: number;
}

export interface LogPatternResult {
  pattern: string;
  level: string;
  service: string;
  matches: number;
  firstSeen: number;
  lastSeen: number;
  examples: string[];
}

export interface TopErrorResult {
  message: string;
  count: number;
  firstSeen: number;
  lastSeen: number;
  services: string[];
}

export interface ServiceBreakdownResult {
  service: string;
  totalLogs: number;
  errorCount: number;
  errorPercentage: number;
  topError: string;
}

export interface ILogsRepository {
  ingest(logs: LogEntry[]): Promise<void>;
  query(
    filter: LogQueryFilter,
    limit?: number,
    offset?: number,
  ): Promise<LogQueryResult>;
  search(
    query: string,
    filter: LogQueryFilter,
    limit?: number,
  ): Promise<LogQueryResult>;
  getServiceNames(organizationId: string): Promise<string[]>;
  getStats(
    filter: LogQueryFilter,
  ): Promise<{
    total: number;
    byService: Record<string, number>;
    bySeverity: Record<string, number>;
  }>;
  getPatterns(
    filter: LogQueryFilter,
    limit?: number,
  ): Promise<LogPatternResult[]>;
  getTopErrors(
    filter: LogQueryFilter,
    limit?: number,
  ): Promise<TopErrorResult[]>;
  getServiceBreakdown(
    filter: LogQueryFilter,
    limit?: number,
  ): Promise<ServiceBreakdownResult[]>;
}

export const LOGS_REPOSITORY = "ILogsRepository";
