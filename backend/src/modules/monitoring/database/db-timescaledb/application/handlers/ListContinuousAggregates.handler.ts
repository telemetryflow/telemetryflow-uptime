import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { ListContinuousAggregatesQuery } from "../queries/ListContinuousAggregates.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(ListContinuousAggregatesQuery)
export class ListContinuousAggregatesHandler implements IQueryHandler<ListContinuousAggregatesQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: ListContinuousAggregatesQuery): Promise<any> {
    const caggs = await this.metricsRepo.queryContinuousAggregates(query.instanceId, query.organizationId);
    return { continuousAggregates: caggs };
  }
}
