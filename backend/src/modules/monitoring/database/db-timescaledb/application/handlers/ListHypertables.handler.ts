import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { ListHypertablesQuery } from "../queries/ListHypertables.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(ListHypertablesQuery)
export class ListHypertablesHandler implements IQueryHandler<ListHypertablesQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: ListHypertablesQuery): Promise<any> {
    const hypertables = await this.metricsRepo.queryHypertables(query.instanceId, query.organizationId);
    return { hypertables };
  }
}
