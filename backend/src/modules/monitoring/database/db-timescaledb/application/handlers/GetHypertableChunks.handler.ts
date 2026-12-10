import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetHypertableChunksQuery } from "../queries/GetHypertableChunks.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(GetHypertableChunksQuery)
export class GetHypertableChunksHandler implements IQueryHandler<GetHypertableChunksQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: GetHypertableChunksQuery): Promise<any> {
    const chunks = await this.metricsRepo.queryChunks(query.instanceId, query.organizationId, query.hypertableName);
    return { chunks };
  }
}
