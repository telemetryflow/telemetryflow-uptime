import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListRumErrorsQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumPaginated,
  RumErrorGroupRow,
} from '../../domain';

@QueryHandler(ListRumErrorsQuery)
export class ListRumErrorsHandler implements IQueryHandler<ListRumErrorsQuery> {
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(
    query: ListRumErrorsQuery,
  ): Promise<RumPaginated<RumErrorGroupRow>> {
    return this.rumQueryRepository.listErrors(query.organizationId, {
      page: query.page,
      pageSize: query.pageSize,
      from: query.from,
      to: query.to,
      appId: query.appId,
      release: query.release,
      type: query.type,
    });
  }
}
