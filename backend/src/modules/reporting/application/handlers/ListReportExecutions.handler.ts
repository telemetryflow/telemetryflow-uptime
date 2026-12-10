import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListReportExecutionsQuery } from "../queries";
import { ReportExecutionResponseDto } from "../dto";
import {
  REPORT_EXECUTION_REPOSITORY,
  IReportExecutionRepository,
} from "../../domain/repositories/IReportExecutionRepository";

export interface PaginatedReportExecutionsResponse {
  data: ReportExecutionResponseDto[];
  total: number;
}

@QueryHandler(ListReportExecutionsQuery)
export class ListReportExecutionsHandler implements IQueryHandler<ListReportExecutionsQuery> {
  constructor(
    @Inject(REPORT_EXECUTION_REPOSITORY)
    private readonly reportExecutionRepository: IReportExecutionRepository,
  ) {}

  async execute(
    query: ListReportExecutionsQuery,
  ): Promise<PaginatedReportExecutionsResponse> {
    const { data, total } =
      await this.reportExecutionRepository.findByOrganization(
        query.organizationId,
        {
          page: query.page,
          pageSize: query.pageSize,
          status: query.status,
          definitionId: query.definitionId,
        },
      );

    return {
      data: data.map((execution) =>
        ReportExecutionResponseDto.fromEntity(execution),
      ),
      total,
    };
  }
}
