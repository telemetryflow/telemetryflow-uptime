import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListRumResourcesQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumPaginated,
  RumResourceRow,
} from '../../domain';

@QueryHandler(ListRumResourcesQuery)
export class ListRumResourcesHandler
  implements IQueryHandler<ListRumResourcesQuery>
{
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(
    query: ListRumResourcesQuery,
  ): Promise<RumPaginated<RumResourceRow>> {
    return this.rumQueryRepository.listResources(query.organizationId, {
      page: query.page,
      pageSize: query.pageSize,
      from: query.from,
      to: query.to,
      appId: query.appId,
      sessionId: query.sessionId,
      viewId: query.viewId,
      statusCode: query.statusCode,
    });
  }
}
