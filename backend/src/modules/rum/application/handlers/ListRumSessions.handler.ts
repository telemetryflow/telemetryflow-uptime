import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListRumSessionsQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumPaginated,
  RumSessionRow,
} from '../../domain';

@QueryHandler(ListRumSessionsQuery)
export class ListRumSessionsHandler
  implements IQueryHandler<ListRumSessionsQuery>
{
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(
    query: ListRumSessionsQuery,
  ): Promise<RumPaginated<RumSessionRow>> {
    return this.rumQueryRepository.listSessions(query.organizationId, {
      page: query.page,
      pageSize: query.pageSize,
      from: query.from,
      to: query.to,
      appId: query.appId,
      country: query.country,
      deviceType: query.deviceType,
      browser: query.browser,
      hasError: query.hasError,
      minDurationMs: query.minDurationMs,
    });
  }
}
