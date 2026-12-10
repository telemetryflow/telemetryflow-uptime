import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSqliteMetricsQuery } from "../queries/GetSqliteMetrics.query";
import { Sqlite3ClickHouseService } from "../../infrastructure/services/Sqlite3ClickHouse.service";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

@QueryHandler(GetSqliteMetricsQuery)
export class GetSqliteMetricsHandler implements IQueryHandler<GetSqliteMetricsQuery> {
  private readonly cache = getModuleCache('db-sqlite3');

  constructor(
    private readonly chService: Sqlite3ClickHouseService,
  ) {}

  async execute(query: GetSqliteMetricsQuery) {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      i: query.instanceId, m: query.metricNames, f: query.from?.getTime(), t: query.to?.getTime(), s: query.step,
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const table = query.step >= 86400
      ? "db_sqlite3_metrics_1d"
      : query.step >= 3600
        ? "db_sqlite3_metrics_1h"
        : query.step >= 60
          ? "db_sqlite3_metrics_1m"
          : "db_sqlite3_metrics";

    const rows = await this.chService.queryMetrics({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      metricNames: query.metricNames,
      from: query.from,
      to: query.to,
      table,
    });

    const seriesMap = new Map<string, any[]>();
    for (const r of rows) {
      if (!seriesMap.has(r.metricName)) seriesMap.set(r.metricName, []);
      seriesMap.get(r.metricName)!.push({
        timestamp: r.timestamp,
        avg: r.avgValue,
        min: r.minValue,
        max: r.maxValue,
      });
    }

    const series = Array.from(seriesMap.entries()).map(([name, data]) => ({
      metric_name: name,
      data,
    }));

    const result = {
      instance_id: query.instanceId,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      step: `${query.step}s`,
      series,
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
