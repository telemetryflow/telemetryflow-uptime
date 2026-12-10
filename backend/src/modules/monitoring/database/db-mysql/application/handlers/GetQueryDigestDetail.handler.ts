import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetQueryDigestDetailQuery } from '../queries/GetQueryDigestDetail.query';
import { QueryAnalyticsService } from '../services/QueryAnalytics.service';

@QueryHandler(GetQueryDigestDetailQuery)
export class GetQueryDigestDetailHandler implements IQueryHandler<GetQueryDigestDetailQuery> {
  constructor(private readonly analyticsService: QueryAnalyticsService) {}

  async execute(query: GetQueryDigestDetailQuery) {
    return this.analyticsService.getDigestDetail(query.organizationId, query.instanceId, query.digest, query.from, query.to);
  }
}
