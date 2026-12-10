import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, ForbiddenException } from "@nestjs/common";
import { GetReportDefinitionQuery } from "../queries";
import { ReportDefinitionResponseDto } from "../dto";
import {
  REPORT_DEFINITION_REPOSITORY,
  IReportDefinitionRepository,
} from "../../domain/repositories/IReportDefinitionRepository";

@QueryHandler(GetReportDefinitionQuery)
export class GetReportDefinitionHandler implements IQueryHandler<GetReportDefinitionQuery> {
  constructor(
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
  ) {}

  async execute(
    query: GetReportDefinitionQuery,
  ): Promise<ReportDefinitionResponseDto> {
    const definition = await this.reportDefinitionRepository.findById(query.id);

    if (!definition) {
      throw new NotFoundException("Report definition not found");
    }

    if (definition.getOrganizationId() !== query.organizationId) {
      throw new ForbiddenException("Access denied");
    }

    return ReportDefinitionResponseDto.fromDomain(definition);
  }
}
