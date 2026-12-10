import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { TELEMETRY_SOFT_LIMIT, TELEMETRY_HARD_LIMIT, TELEMETRY_SCAN_LIMIT } from "@/shared/constants/telemetry-limits";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  ILogsRepository,
  LogEntry,
  LogQueryFilter,
  LogQueryResult,
  LogPatternResult,
  TopErrorResult,
  ServiceBreakdownResult,
} from "../../domain/repositories";

@Injectable()
export class LogsClickHouseRepository implements ILogsRepository {
  private readonly logger = new Logger(LogsClickHouseRepository.name);
  private readonly cache = getModuleCache("telemetry-logs");

  constructor(private readonly clickhouse: ClickHouseService) {}

  /** Qualify a table name with the configured database prefix */
  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async ingest(logs: LogEntry[]): Promise<void> {
    if (logs.length === 0) return;

    const records = logs.map((log) => ({
      timestamp: log.timestamp.toISOString(),
      observed_timestamp:
        log.observedTimestamp?.toISOString() || log.timestamp.toISOString(),
      trace_id: log.traceId || "",
      span_id: log.spanId || "",
      trace_flags: 0,
      severity_text: log.severityText,
      severity_number: log.severityNumber,
      service_name: log.serviceName,
      organization_id: log.organizationId,
      workspace_id: log.workspaceId || null,
      tenant_id: log.tenantId || null,
      body: log.body,
      resource_attributes: log.resourceAttributes,
      log_attributes: log.logAttributes,
    }));

    await this.clickhouse.insertLogs(records);
  }

  async query(
    filter: LogQueryFilter,
    limit = TELEMETRY_SOFT_LIMIT,
    offset = 0,
  ): Promise<LogQueryResult> {
    const cacheKey = MetricsCache.buildKey({
      method: "query",
      filter,
      limit,
      offset,
    });

    const cached = this.cache.get<LogQueryResult>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    let query = `
      SELECT
        timestamp,
        observed_timestamp as observedTimestamp,
        trace_id as traceId,
        span_id as spanId,
        severity_text as severityText,
        severity_number as severityNumber,
        service_name as serviceName,
        body,
        resource_attributes as resourceAttributes,
        log_attributes as logAttributes,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("logs")}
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

    if (filter.severityText) {
      query += ` AND severity_text = {severityText:String}`;
      params.severityText = filter.severityText;
    }

    if (filter.severityNumber !== undefined) {
      query += ` AND severity_number >= {severityNumber:UInt8}`;
      params.severityNumber = filter.severityNumber;
    }

    if (filter.traceId) {
      query += ` AND trace_id = {traceId:String}`;
      params.traceId = filter.traceId;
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
    const logs = (await result.json()) as LogEntry[];

    const queryResult: LogQueryResult = {
      logs,
      total: logs.length,
    };
    this.cache.set(cacheKey, queryResult);
    return queryResult;
  }

  async search(
    searchQuery: string,
    filter: LogQueryFilter,
    limit = TELEMETRY_SOFT_LIMIT,
  ): Promise<LogQueryResult> {
    const client = this.clickhouse.getClient();

    let query = `
      SELECT
        timestamp,
        observed_timestamp as observedTimestamp,
        trace_id as traceId,
        span_id as spanId,
        severity_text as severityText,
        severity_number as severityNumber,
        service_name as serviceName,
        body,
        resource_attributes as resourceAttributes,
        log_attributes as logAttributes,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("logs")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND positionCaseInsensitive(body, {searchQuery:String}) > 0
    `;

    const params: Record<string, unknown> = {
      organizationId: filter.organizationId,
      from: filter.from.toISOString(),
      to: filter.to.toISOString(),
      searchQuery,
    };

    if (filter.serviceName) {
      query += ` AND service_name = {serviceName:String}`;
      params.serviceName = filter.serviceName;
    }

    query += ` ORDER BY timestamp DESC LIMIT {limit:UInt32}`;
    params.limit = limit;

    const result = await client.query({
      query,
      query_params: params,
      format: "JSONEachRow",
    });
    const logs = (await result.json()) as LogEntry[];

    return {
      logs,
      total: logs.length,
    };
  }

  async getServiceNames(organizationId: string): Promise<string[]> {
    const client = this.clickhouse.getClient();

    const query = `
      SELECT DISTINCT service_name
      FROM ${this.q("logs")}
      WHERE organization_id = {organizationId:String}
        AND timestamp > now64(3) - INTERVAL 24 HOUR
      ORDER BY service_name
      LIMIT 500
    `;

    const result = await client.query({
      query,
      query_params: { organizationId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{ service_name: string }>;
    return rows.map((r) => r.service_name);
  }

  async getStats(filter: LogQueryFilter): Promise<{
    total: number;
    byService: Record<string, number>;
    bySeverity: Record<string, number>;
  }> {
    const cacheKey = MetricsCache.buildKey({
      method: "getStats",
      filter,
    });

    const cached = this.cache.get<{
      total: number;
      byService: Record<string, number>;
      bySeverity: Record<string, number>;
    }>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    // Single query replaces 3 serial queries: aggregate by (service_name, severity_text)
    // then derive total, byService, bySeverity from the result set in JS.
    const statsQuery = `
      SELECT service_name, severity_text, count() AS cnt
      FROM ${this.q("logs")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY service_name, severity_text
    `;

    const result = await client.query({
      query: statsQuery,
      query_params: {
        organizationId: filter.organizationId,
        from: filter.from.toISOString(),
        to: filter.to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      service_name: string;
      severity_text: string;
      cnt: string;
    }>;

    let total = 0;
    const byService: Record<string, number> = {};
    const bySeverity: Record<string, number> = {};

    for (const row of rows) {
      const cnt = parseInt(row.cnt, 10);
      total += cnt;
      byService[row.service_name] = (byService[row.service_name] || 0) + cnt;
      bySeverity[row.severity_text] = (bySeverity[row.severity_text] || 0) + cnt;
    }

    const statsResult = { total, byService, bySeverity };
    this.cache.set(cacheKey, statsResult);
    return statsResult;
  }

  async getPatterns(
    filter: LogQueryFilter,
    limit = 20,
  ): Promise<LogPatternResult[]> {
    const cacheKey = MetricsCache.buildKey({
      method: "getPatterns",
      filter,
      limit,
    });

    const cached = this.cache.get<LogPatternResult[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    const query = `
      SELECT
        replaceRegexpAll(
          replaceRegexpAll(
            replaceRegexpAll(
              replaceRegexpAll(
                replaceRegexpAll(body,
                  '\\\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\\\b', '<uuid>'),
                '\\\\b[0-9a-f]{16,}\\\\b', '<hex>'),
              '\\\\b\\\\d{4}-\\\\d{2}-\\\\d{2}[T ]\\\\d{2}:\\\\d{2}:\\\\d{2}[.\\\\d]*\\\\b', '<ts>'),
            '\\\\b\\\\d{1,3}\\\\.\\\\d{1,3}\\\\.\\\\d{1,3}\\\\.\\\\d{1,3}\\\\b', '<ip>'),
          '\\\\b\\\\d+\\\\b', '<*>'
        ) AS pattern,
        any(severity_text) AS level,
        any(service_name) AS service,
        count() AS matches,
        toUnixTimestamp64Milli(min(timestamp)) AS first_seen,
        toUnixTimestamp64Milli(max(timestamp)) AS last_seen,
        groupArray(3)(body) AS examples
      FROM ${this.q("logs")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY pattern
      ORDER BY matches DESC
      LIMIT {limit:UInt32}
    `;

    const result = await client.query({
      query,
      query_params: {
        organizationId: filter.organizationId,
        from: filter.from.toISOString(),
        to: filter.to.toISOString(),
        limit,
      },
      format: "JSONEachRow",
      clickhouse_settings: {
        max_execution_time: 60,
        max_rows_to_read: String(TELEMETRY_SCAN_LIMIT),
        read_overflow_mode: "break" as const,
      },
    });

    const rows = (await result.json()) as Array<{
      pattern: string;
      level: string;
      service: string;
      matches: string;
      first_seen: string;
      last_seen: string;
      examples: string[];
    }>;

    const patterns = rows.map((r) => ({
      pattern: r.pattern,
      level: (r.level || "info").toLowerCase(),
      service: r.service || "",
      matches: parseInt(r.matches, 10),
      firstSeen: parseInt(r.first_seen, 10),
      lastSeen: parseInt(r.last_seen, 10),
      examples: r.examples || [],
    }));
    this.cache.set(cacheKey, patterns);
    return patterns;
  }

  async getTopErrors(
    filter: LogQueryFilter,
    limit = 10,
  ): Promise<TopErrorResult[]> {
    const cacheKey = MetricsCache.buildKey({
      method: "getTopErrors",
      filter,
      limit,
    });

    const cached = this.cache.get<TopErrorResult[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    const query = `
      SELECT
        body AS message,
        count() AS count,
        toUnixTimestamp64Milli(min(timestamp)) AS first_seen,
        toUnixTimestamp64Milli(max(timestamp)) AS last_seen,
        groupUniqArray(service_name) AS services
      FROM ${this.q("logs")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND severity_number >= 17
      GROUP BY body
      ORDER BY count DESC
      LIMIT {limit:UInt32}
    `;

    const result = await client.query({
      query,
      query_params: {
        organizationId: filter.organizationId,
        from: filter.from.toISOString(),
        to: filter.to.toISOString(),
        limit,
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      message: string;
      count: string;
      first_seen: string;
      last_seen: string;
      services: string[];
    }>;

    const topErrors = rows.map((r) => ({
      message: r.message,
      count: parseInt(r.count, 10),
      firstSeen: parseInt(r.first_seen, 10),
      lastSeen: parseInt(r.last_seen, 10),
      services: r.services || [],
    }));
    this.cache.set(cacheKey, topErrors);
    return topErrors;
  }

  async getServiceBreakdown(
    filter: LogQueryFilter,
    limit = 20,
  ): Promise<ServiceBreakdownResult[]> {
    const cacheKey = MetricsCache.buildKey({
      method: "getServiceBreakdown",
      filter,
      limit,
    });

    const cached = this.cache.get<ServiceBreakdownResult[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    // Main breakdown
    const breakdownQuery = `
      SELECT
        service_name AS service,
        count() AS total_logs,
        countIf(severity_number >= 17) AS error_count,
        round(countIf(severity_number >= 17) * 100.0 / count(), 2) AS error_percentage
      FROM ${this.q("logs")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY service_name
      ORDER BY total_logs DESC
      LIMIT {limit:UInt32}
    `;

    const params = {
      organizationId: filter.organizationId,
      from: filter.from.toISOString(),
      to: filter.to.toISOString(),
      limit,
    };

    const breakdownResult = await client.query({
      query: breakdownQuery,
      query_params: params,
      format: "JSONEachRow",
    });

    const breakdownRows = (await breakdownResult.json()) as Array<{
      service: string;
      total_logs: string;
      error_count: string;
      error_percentage: string;
    }>;

    if (breakdownRows.length === 0) return [];

    // Get top error per service
    const serviceNames = breakdownRows.map((r) => r.service);
    const topErrorQuery = `
      SELECT
        service_name AS service,
        body AS top_error,
        count() AS cnt
      FROM ${this.q("logs")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND severity_number >= 17
        AND service_name IN ({serviceNames:Array(String)})
      GROUP BY service_name, body
      ORDER BY service_name, cnt DESC
      LIMIT 1 BY service_name
    `;

    let topErrorMap: Record<string, string> = {};
    try {
      const topErrorResult = await client.query({
        query: topErrorQuery,
        query_params: { ...params, serviceNames },
        format: "JSONEachRow",
      });

      const topErrorRows = (await topErrorResult.json()) as Array<{
        service: string;
        top_error: string;
      }>;

      for (const row of topErrorRows) {
        topErrorMap[row.service] = row.top_error;
      }
    } catch {
      // If top-error subquery fails, continue without it
    }

    const breakdown = breakdownRows.map((r) => ({
      service: r.service,
      totalLogs: parseInt(r.total_logs, 10),
      errorCount: parseInt(r.error_count, 10),
      errorPercentage: parseFloat(r.error_percentage),
      topError: topErrorMap[r.service] || "",
    }));
    this.cache.set(cacheKey, breakdown);
    return breakdown;
  }
}
