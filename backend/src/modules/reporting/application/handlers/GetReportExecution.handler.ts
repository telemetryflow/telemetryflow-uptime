import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, ForbiddenException } from "@nestjs/common";
import { GetReportExecutionQuery } from "../queries";
import { ReportExecutionResponseDto } from "../dto";
import {
  REPORT_EXECUTION_REPOSITORY,
  IReportExecutionRepository,
} from "../../domain/repositories/IReportExecutionRepository";

@QueryHandler(GetReportExecutionQuery)
export class GetReportExecutionHandler implements IQueryHandler<GetReportExecutionQuery> {
  constructor(
    @Inject(REPORT_EXECUTION_REPOSITORY)
    private readonly reportExecutionRepository: IReportExecutionRepository,
  ) {}

  async execute(
    query: GetReportExecutionQuery,
  ): Promise<ReportExecutionResponseDto> {
    const execution = await this.reportExecutionRepository.findById(query.id);

    if (!execution) {
      throw new NotFoundException("Report execution not found");
    }

    if (execution.organizationId !== query.organizationId) {
      throw new ForbiddenException("Access denied");
    }

    return ReportExecutionResponseDto.fromEntity(execution);
  }
}
