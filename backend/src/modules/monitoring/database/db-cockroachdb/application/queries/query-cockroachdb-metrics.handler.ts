import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryCockroachdbMetricsQuery } from "./query-cockroachdb-metrics.query";
import { CockroachdbMetricsRepository } from "../../infrastructure/persistence/repositories/cockroachdb-metrics.repository";
import { MetricSeries } from "../../domain/repositories/ICockroachdbMetricsRepository";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

export interface CockroachdbMetricsResponse {
  instanceId: string;
  from: string;
  to: string;
  step: number;
  series: MetricSeries[];
}

@QueryHandler(QueryCockroachdbMetricsQuery)
@Injectable()
export class QueryCockroachdbMetricsHandler
  implements IQueryHandler<QueryCockroachdbMetricsQuery>
{
  private readonly cache = getModuleCache('db-cockroachdb');

  constructor(private readonly metricsRepo: CockroachdbMetricsRepository) {}

  async execute(query: QueryCockroachdbMetricsQuery): Promise<CockroachdbMetricsResponse> {
    const { instanceId, organizationId, metricNames, from, to, step } = query;

    const cacheKey = MetricsCache.buildKey({
      organizationId,
      i: instanceId, m: metricNames, f: from?.getTime(), t: to?.getTime(), s: step,
    });
    const cached = this.cache.get<CockroachdbMetricsResponse>(cacheKey);
    if (cached) return cached;

    const series = await this.metricsRepo.queryTimeSeries(
      organizationId, instanceId, metricNames, from, to, step,
    );

    const result = { instanceId, from: from.toISOString(), to: to.toISOString(), step, series };
    this.cache.set(cacheKey, result);
    return result;
  }
}
