import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetReportStatsQuery } from "../queries";
import {
  REPORT_EXECUTION_REPOSITORY,
  IReportExecutionRepository,
  ReportStats,
} from "../../domain/repositories/IReportExecutionRepository";

@QueryHandler(GetReportStatsQuery)
export class GetReportStatsHandler implements IQueryHandler<GetReportStatsQuery> {
  constructor(
    @Inject(REPORT_EXECUTION_REPOSITORY)
    private readonly reportExecutionRepository: IReportExecutionRepository,
  ) {}

  async execute(query: GetReportStatsQuery): Promise<ReportStats> {
    return this.reportExecutionRepository.getStats(query.organizationId);
  }
}
