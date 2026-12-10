import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryCockroachdbRangeHeatmapQuery } from "./query-cockroachdb-range-heatmap.query";
import { CockroachdbMetricsRepository } from "../../infrastructure/persistence/repositories/cockroachdb-metrics.repository";

export interface CockroachdbRangeHeatmapResponse {
  instanceId: string;
  heatmap: Record<string, Record<string, number>>;
}

@QueryHandler(QueryCockroachdbRangeHeatmapQuery)
@Injectable()
export class QueryCockroachdbRangeHeatmapHandler
  implements IQueryHandler<QueryCockroachdbRangeHeatmapQuery>
{
  constructor(private readonly metricsRepo: CockroachdbMetricsRepository) {}

  async execute(query: QueryCockroachdbRangeHeatmapQuery): Promise<CockroachdbRangeHeatmapResponse> {
    const { instanceId, organizationId } = query;

    const heatmap = await this.metricsRepo.queryRangeHeatmap(
      organizationId,
      instanceId,
    );

    return {
      instanceId,
      heatmap,
    };
  }
}
