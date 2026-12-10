import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  ICorrelationsRepository,
  SignalCorrelation,
  CorrelationQueryFilter,
  CorrelationQueryResult,
  TimelineEntry,
} from "../../domain/repositories";

@Injectable()
export class CorrelationsClickHouseRepository implements ICorrelationsRepository {
  private readonly logger = new Logger(CorrelationsClickHouseRepository.name);
  private readonly cache = getModuleCache("telemetry-correlations");

  constructor(private readonly clickhouse: ClickHouseService) {}

  /** Qualify a table name with the configured database prefix */
  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async query(
    filter: CorrelationQueryFilter,
    limit = TELEMETRYFLOW_SOFT_LIMIT,
  ): Promise<CorrelationQueryResult> {
    const cacheKey = MetricsCache.buildKey({
      method: "query",
      filter,
      limit,
    });

    const cached = this.cache.get<CorrelationQueryResult>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    let query = `
      SELECT
        timestamp,
        correlation_id as correlationId,
        trace_id as traceId,
        span_id as spanId,
        log_id as logId,
        metric_name as metricName,
        service_name as serviceName,
        correlation_type as correlationType,
        labels,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("signal_correlations")}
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

    if (filter.correlationType) {
      query += ` AND correlation_type = {correlationType:String}`;
      params.correlationType = filter.correlationType;
    }

    if (filter.workspaceId) {
      query += ` AND workspace_id = {workspaceId:String}`;
      params.workspaceId = filter.workspaceId;
    }

    if (filter.tenantId) {
      query += ` AND tenant_id = {tenantId:String}`;
      params.tenantId = filter.tenantId;
    }

    query += ` ORDER BY timestamp DESC LIMIT {limit:UInt32}`;
    params.limit = limit;

    const result = await client.query({
      query,
      query_params: params,
      format: "JSONEachRow",
    });
    const correlations = (await result.json()) as SignalCorrelation[];

    const queryResult: CorrelationQueryResult = {
      correlations,
      total: correlations.length,
    };
    this.cache.set(cacheKey, queryResult);
    return queryResult;
  }

  async getForTrace(
    traceId: string,
    organizationId: string,
  ): Promise<SignalCorrelation[]> {
    const client = this.clickhouse.getClient();

    const query = `
      SELECT
        timestamp,
        correlation_id as correlationId,
        trace_id as traceId,
        span_id as spanId,
        log_id as logId,
        metric_name as metricName,
        service_name as serviceName,
        correlation_type as correlationType,
        labels,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("signal_correlations")}
      WHERE organization_id = {organizationId:String}
        AND trace_id = {traceId:String}
      ORDER BY timestamp ASC
    `;

    const result = await client.query({
      query,
      query_params: { organizationId, traceId },
      format: "JSONEachRow",
    });

    return (await result.json()) as SignalCorrelation[];
  }

  async getUnifiedTimeline(
    serviceName: string,
    organizationId: string,
    from: Date,
    to: Date,
    limit = TELEMETRYFLOW_SOFT_LIMIT,
  ): Promise<TimelineEntry[]> {
    const cacheKey = MetricsCache.buildKey({
      method: "getUnifiedTimeline",
      serviceName,
      organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
      limit,
    });

    const cached = this.cache.get<TimelineEntry[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    // Union of traces, logs, and metrics for the service
    const tracesTable = this.q("traces");
    const logsTable = this.q("logs");
    const metricsTable = this.q("metrics");
    const query = `
      SELECT timestamp, type, id, serviceName, summary, data FROM (
        -- Traces
        SELECT
          timestamp,
          'trace' as type,
          span_id as id,
          service_name as serviceName,
          concat(span_name, ' (', status_code, ')') as summary,
          map('trace_id', trace_id, 'span_name', span_name, 'duration_ms', toString(duration_ns / 1000000)) as data
        FROM ${tracesTable}
        WHERE organization_id = {organizationId:String}
          AND service_name = {serviceName:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)

        UNION ALL

        -- Logs
        SELECT
          timestamp,
          'log' as type,
          toString(timestamp) as id,
          service_name as serviceName,
          concat('[', severity_text, '] ', substring(body, 1, 100)) as summary,
          map('severity', severity_text, 'trace_id', trace_id, 'body', substring(body, 1, 500)) as data
        FROM ${logsTable}
        WHERE organization_id = {organizationId:String}
          AND service_name = {serviceName:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)

        UNION ALL

        -- Metrics
        SELECT
          timestamp,
          'metric' as type,
          concat(metric_name, '_', toString(timestamp)) as id,
          service_name as serviceName,
          concat(metric_name, ': ', toString(value)) as summary,
          map('metric_name', metric_name, 'value', toString(value)) as data
        FROM ${metricsTable}
        WHERE organization_id = {organizationId:String}
          AND service_name = {serviceName:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      )
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
    `;

    const result = await client.query({
      query,
      query_params: {
        organizationId,
        serviceName,
        from: from.toISOString(),
        to: to.toISOString(),
        limit,
      },
      format: "JSONEachRow",
    });

    const timeline = (await result.json()) as TimelineEntry[];
    this.cache.set(cacheKey, timeline);
    return timeline;
  }
}
