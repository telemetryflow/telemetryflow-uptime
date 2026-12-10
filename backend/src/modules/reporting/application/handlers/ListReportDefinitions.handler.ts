import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListReportDefinitionsQuery } from "../queries";
import { ReportDefinitionResponseDto } from "../dto";
import {
  REPORT_DEFINITION_REPOSITORY,
  IReportDefinitionRepository,
} from "../../domain/repositories/IReportDefinitionRepository";

export interface PaginatedReportDefinitionsResponse {
  data: ReportDefinitionResponseDto[];
  total: number;
}

@QueryHandler(ListReportDefinitionsQuery)
export class ListReportDefinitionsHandler implements IQueryHandler<ListReportDefinitionsQuery> {
  constructor(
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
  ) {}

  async execute(
    query: ListReportDefinitionsQuery,
  ): Promise<PaginatedReportDefinitionsResponse> {
    const { data, total } =
      await this.reportDefinitionRepository.findByOrganization(
        query.organizationId,
        {
          page: query.page,
          pageSize: query.pageSize,
          type: query.type,
          schedule: query.schedule,
          enabled: query.enabled,
          search: query.search,
        },
      );

    return {
      data: data.map((definition) =>
        ReportDefinitionResponseDto.fromDomain(definition),
      ),
      total,
    };
  }
}
