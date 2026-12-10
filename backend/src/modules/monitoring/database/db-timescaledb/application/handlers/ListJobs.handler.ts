import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { ListJobsQuery } from "../queries/ListJobs.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(ListJobsQuery)
export class ListJobsHandler implements IQueryHandler<ListJobsQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: ListJobsQuery): Promise<any> {
    const jobs = await this.metricsRepo.queryJobs(query.instanceId, query.organizationId);
    return { jobs };
  }
}
