import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetCompressionStatsQuery } from "../queries/GetCompressionStats.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(GetCompressionStatsQuery)
export class GetCompressionStatsHandler implements IQueryHandler<GetCompressionStatsQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: GetCompressionStatsQuery): Promise<any> {
    const stats = await this.metricsRepo.queryCompressionStats(query.instanceId, query.organizationId);
    return { compressionStats: stats };
  }
}
