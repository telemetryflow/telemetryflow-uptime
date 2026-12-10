import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { ListQueryDigestsQuery } from '../queries/ListQueryDigests.query';
import { QueryAnalyticsService } from '../services/QueryAnalytics.service';

@QueryHandler(ListQueryDigestsQuery)
export class ListQueryDigestsHandler implements IQueryHandler<ListQueryDigestsQuery> {
  constructor(private readonly analyticsService: QueryAnalyticsService) {}

  async execute(query: ListQueryDigestsQuery) {
    return this.analyticsService.listDigests(query.organizationId, query.instanceId, query.from, query.to, query.sort, query.order, query.schema, query.page, query.pageSize);
  }
}
