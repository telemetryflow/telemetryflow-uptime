import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseMetricsQuery } from "./query-clickhouse-metrics.query";
import { ClickHouseMetricsRepository } from "../../infrastructure/persistence/repositories/clickhouse-metrics.repository";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

export interface MetricDataPoint {
  timestamp: string;
  metricName: string;
  avgValue: number;
  minValue: number;
  maxValue: number;
  count: number;
}

export interface TimeSeriesResponse {
  instanceId: string;
  from: string;
  to: string;
  step: number;
  table: string;
  series: MetricDataPoint[];
}

@QueryHandler(QueryClickHouseMetricsQuery)
@Injectable()
export class QueryClickHouseMetricsHandler
  implements IQueryHandler<QueryClickHouseMetricsQuery>
{
  private readonly cache = getModuleCache('db-clickhouse');

  constructor(private readonly metricsRepo: ClickHouseMetricsRepository) {}

  async execute(query: QueryClickHouseMetricsQuery): Promise<TimeSeriesResponse> {
    const { instanceId, organizationId, metricNames, from, to, step } = query;

    const cacheKey = MetricsCache.buildKey({
      organizationId,
      i: instanceId, m: metricNames, f: from?.getTime(), t: to?.getTime(), s: step,
    });
    const cached = this.cache.get<TimeSeriesResponse>(cacheKey);
    if (cached) return cached;

    let table: string;
    if (step < 300) {
      table = "db_clickhouse_metrics";
    } else if (step < 3600) {
      table = "db_clickhouse_metrics_1m";
    } else if (step < 86400) {
      table = "db_clickhouse_metrics_1h";
    } else {
      table = "db_clickhouse_metrics_1d";
    }

    const series = await this.metricsRepo.queryMetrics({
      instanceId, organizationId, metricNames, from, to, table,
    });

    const result = { instanceId, from: from.toISOString(), to: to.toISOString(), step, table, series };
    this.cache.set(cacheKey, result);
    return result;
  }
}
