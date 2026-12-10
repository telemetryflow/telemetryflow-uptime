import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetClusterMetricsQuery } from "./get-cluster-metrics.query";
import {
  AtlasMetricsClickhouseRepository,
  AtlasMetricQueryResult,
} from "../../infrastructure/persistence/repositories/AtlasMetricsClickhouseRepository";

export interface GetClusterMetricsResult {
  connectionId: string;
  clusterName?: string;
  table: string;
  from: string;
  to: string;
  metrics: AtlasMetricQueryResult[];
}

@QueryHandler(GetClusterMetricsQuery)
export class GetClusterMetricsHandler
  implements IQueryHandler<GetClusterMetricsQuery, GetClusterMetricsResult>
{
  constructor(private readonly metricsRepo: AtlasMetricsClickhouseRepository) {}

  async execute(query: GetClusterMetricsQuery): Promise<GetClusterMetricsResult> {
    const now = new Date();
    const from = query.from ?? new Date(now.getTime() - 6 * 60 * 60 * 1000); // default: 6h ago
    const to = query.to ?? now;

    // Determine which table to use: explicit granularity or auto-select
    let table: string;
    if (query.granularity) {
      switch (query.granularity) {
        case "raw":
          table = "db_mongodb_atlas_metrics";
          break;
        case "1m":
          table = "db_mongodb_atlas_metrics_1m";
          break;
        case "1h":
          table = "db_mongodb_atlas_metrics_1h";
          break;
        case "1d":
          table = "db_mongodb_atlas_metrics_1d";
          break;
        default:
          table = this.metricsRepo.selectTableForRange(from, to);
      }
    } else {
      table = this.metricsRepo.selectTableForRange(from, to);
    }

    const metrics = await this.metricsRepo.queryMetrics({
      connectionId: query.connectionId,
      organizationId: query.orgId,
      clusterName: query.clusterName,
      measurementNames: query.measurementNames,
      from,
      to,
      table,
    });

    return {
      connectionId: query.connectionId,
      clusterName: query.clusterName,
      table,
      from: from.toISOString(),
      to: to.toISOString(),
      metrics,
    };
  }
}
