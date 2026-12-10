import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetPerconaUserStatsQuery } from '../queries/GetPerconaUserStats.query';
import { PerconaUserStatsService } from '../services/PerconaUserStats.service';

@QueryHandler(GetPerconaUserStatsQuery)
export class GetPerconaUserStatsHandler implements IQueryHandler<GetPerconaUserStatsQuery> {
  constructor(private readonly perconaUserStatsService: PerconaUserStatsService) {}

  async execute(query: GetPerconaUserStatsQuery) {
    const { instanceId, organizationId, from, to, sortBy, order, page, pageSize } = query;
    return this.perconaUserStatsService.getUserStats(instanceId, organizationId, from, to, sortBy, order, page, pageSize);
  }
}
