import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { ILogsRepository, LOGS_REPOSITORY } from '../../domain/repositories/ILogsRepository';
import { GetLogFieldsQuery } from '../queries/GetLogFields.query';
import { LogFieldsResponseDto } from '../dto/LogsQueryResponse.dto';

@Injectable()
@QueryHandler(GetLogFieldsQuery)
export class GetLogFieldsHandler implements IQueryHandler<GetLogFieldsQuery, LogFieldsResponseDto> {
  constructor(
    @Inject(LOGS_REPOSITORY)
    private readonly repo: ILogsRepository,
  ) {}

  async execute(query: GetLogFieldsQuery): Promise<LogFieldsResponseDto> {
    const services = await this.repo.getServiceNames(query.organizationId);
    return new LogFieldsResponseDto(services);
  }
}
