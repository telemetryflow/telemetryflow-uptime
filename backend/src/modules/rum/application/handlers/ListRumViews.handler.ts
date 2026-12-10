import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListRumViewsQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumPaginated,
  RumViewRow,
} from '../../domain';

@QueryHandler(ListRumViewsQuery)
export class ListRumViewsHandler implements IQueryHandler<ListRumViewsQuery> {
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(query: ListRumViewsQuery): Promise<RumPaginated<RumViewRow>> {
    return this.rumQueryRepository.listViews(query.organizationId, {
      page: query.page,
      pageSize: query.pageSize,
      from: query.from,
      to: query.to,
      appId: query.appId,
      sessionId: query.sessionId,
      urlPath: query.urlPath,
    });
  }
}
