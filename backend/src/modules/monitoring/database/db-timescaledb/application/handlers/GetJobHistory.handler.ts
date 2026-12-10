import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetJobHistoryQuery } from "../queries/GetJobHistory.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(GetJobHistoryQuery)
export class GetJobHistoryHandler implements IQueryHandler<GetJobHistoryQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: GetJobHistoryQuery): Promise<any> {
    const history = await this.metricsRepo.queryJobHistory(
      query.instanceId,
      query.organizationId,
      query.jobName,
      query.limit,
    );
    return { history };
  }
}
