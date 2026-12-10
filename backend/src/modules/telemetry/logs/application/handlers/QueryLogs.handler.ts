import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { ILogsRepository, LOGS_REPOSITORY } from '../../domain/repositories/ILogsRepository';
import { QueryLogsQuery } from '../queries/QueryLogs.query';
import { LogsQueryResponseDto } from '../dto/LogsQueryResponse.dto';

@Injectable()
@QueryHandler(QueryLogsQuery)
export class QueryLogsHandler implements IQueryHandler<QueryLogsQuery, LogsQueryResponseDto> {
  constructor(
    @Inject(LOGS_REPOSITORY)
    private readonly repo: ILogsRepository,
  ) {}

  async execute(query: QueryLogsQuery): Promise<LogsQueryResponseDto> {
    const result = await this.repo.query(
      {
        from: new Date(query.from),
        to: new Date(query.to),
        organizationId: query.organizationId,
        severityText: query.level,
        query: query.search,
      },
      query.limit,
      query.offset,
    );
    return new LogsQueryResponseDto(result.logs, result.total);
  }
}
