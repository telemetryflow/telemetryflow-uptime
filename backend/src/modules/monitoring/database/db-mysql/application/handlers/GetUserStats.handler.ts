import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetUserStatsQuery } from '../queries/GetUserStats.query';
import { MariaDBUserStatsService } from '../services/MariaDBUserStats.service';

@QueryHandler(GetUserStatsQuery)
export class GetUserStatsHandler implements IQueryHandler<GetUserStatsQuery> {
  constructor(private readonly mariaDBUserStatsService: MariaDBUserStatsService) {}

  async execute(query: GetUserStatsQuery) {
    const { instanceId, organizationId, from, to, sortBy, order, page, pageSize } = query;
    return this.mariaDBUserStatsService.getUserStats(
      instanceId,
      organizationId,
      from,
      to,
      sortBy,
      order,
      page,
      pageSize,
    );
  }
}
