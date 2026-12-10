import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetDataNodesQuery } from "../queries/GetDataNodes.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(GetDataNodesQuery)
export class GetDataNodesHandler implements IQueryHandler<GetDataNodesQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: GetDataNodesQuery): Promise<any> {
    const dataNodes = await this.metricsRepo.queryDataNodes(query.instanceId, query.organizationId);
    return { dataNodes };
  }
}
