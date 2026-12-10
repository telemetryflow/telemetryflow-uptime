import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from '@/shared/constants/telemetry-limits';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';
import {
  IExemplarsRepository,
  Exemplar,
  ExemplarQueryFilter,
  ExemplarQueryResult,
} from '../../domain/repositories';

@Injectable()
export class ExemplarsClickHouseRepository implements IExemplarsRepository {
  private readonly logger = new Logger(ExemplarsClickHouseRepository.name);
  private readonly cache = getModuleCache('telemetry-exemplars');

  constructor(private readonly clickhouse: ClickHouseService) {}

  /** Qualify a table name with the configured database prefix */
  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  /** Convert Date to ClickHouse-compatible timestamp string (YYYY-MM-DD HH:MM:SS.SSS) */
  private toChTs(d: Date): string {
    return d.toISOString().replace('T', ' ').replace('Z', '');
  }

  async ingest(exemplars: Exemplar[]): Promise<void> {
    if (exemplars.length === 0) return;

    const client = this.clickhouse.getClient();

    const records = exemplars.map((e) => ({
      timestamp: this.toChTs(e.timestamp),
      metric_name: e.metricName,
      value: e.value,
      trace_id: e.traceId,
      span_id: e.spanId,
      labels: e.labels,
      filtered_labels: e.filteredLabels,
      service_name: e.serviceName,
      organization_id: e.organizationId,
      workspace_id: e.workspaceId || null,
      tenant_id: e.tenantId || null,
    }));

    await client.insert({
      table: 'exemplars',
      values: records,
      format: 'JSONEachRow',
    });
  }

  async query(filter: ExemplarQueryFilter, limit = TELEMETRYFLOW_SOFT_LIMIT): Promise<ExemplarQueryResult> {
    const cacheKey = MetricsCache.buildKey({
      method: 'query',
      filter,
      limit,
    });

    const cached = this.cache.get<ExemplarQueryResult>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    let query = `
      SELECT
        timestamp,
        metric_name as metricName,
        value,
        trace_id as traceId,
        span_id as spanId,
        labels,
        filtered_labels as filteredLabels,
        service_name as serviceName,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("exemplars")}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;

    const params: Record<string, unknown> = {
      organizationId: filter.organizationId,
      from: this.toChTs(filter.from),
      to: this.toChTs(filter.to),
    };

    if (filter.metricName) {
      query += ` AND metric_name = {metricName:String}`;
      params.metricName = filter.metricName;
    }

    if (filter.traceId) {
      query += ` AND trace_id = {traceId:String}`;
      params.traceId = filter.traceId;
    }

    if (filter.serviceName) {
      query += ` AND service_name = {serviceName:String}`;
      params.serviceName = filter.serviceName;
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

    const result = await client.query({ query, query_params: params, format: 'JSONEachRow' });
    const exemplars = (await result.json()) as Exemplar[];

    const queryResult: ExemplarQueryResult = {
      exemplars,
      total: exemplars.length,
    };
    this.cache.set(cacheKey, queryResult);
    return queryResult;
  }

  async getForMetric(
    metricName: string,
    organizationId: string,
    from: Date,
    to: Date,
    limit = TELEMETRYFLOW_SOFT_LIMIT,
  ): Promise<Exemplar[]> {
    const cacheKey = MetricsCache.buildKey({
      method: 'getForMetric',
      metricName,
      organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
      limit,
    });

    const cached = this.cache.get<Exemplar[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    const query = `
      SELECT
        timestamp,
        metric_name as metricName,
        value,
        trace_id as traceId,
        span_id as spanId,
        labels,
        filtered_labels as filteredLabels,
        service_name as serviceName,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("exemplars")}
      WHERE organization_id = {organizationId:String}
        AND metric_name = {metricName:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
    `;

    const result = await client.query({
      query,
      query_params: {
        organizationId,
        metricName,
        from: this.toChTs(from),
        to: this.toChTs(to),
        limit,
      },
      format: 'JSONEachRow',
    });

    const exemplars = (await result.json()) as Exemplar[];
    this.cache.set(cacheKey, exemplars);
    return exemplars;
  }

  async getForTrace(traceId: string, organizationId: string): Promise<Exemplar[]> {
    const client = this.clickhouse.getClient();

    const query = `
      SELECT
        timestamp,
        metric_name as metricName,
        value,
        trace_id as traceId,
        span_id as spanId,
        labels,
        filtered_labels as filteredLabels,
        service_name as serviceName,
        organization_id as organizationId,
        workspace_id as workspaceId,
        tenant_id as tenantId
      FROM ${this.q("exemplars")}
      WHERE organization_id = {organizationId:String}
        AND trace_id = {traceId:String}
      ORDER BY timestamp ASC
    `;

    const result = await client.query({
      query,
      query_params: { organizationId, traceId },
      format: 'JSONEachRow',
    });

    return (await result.json()) as Exemplar[];
  }
}
