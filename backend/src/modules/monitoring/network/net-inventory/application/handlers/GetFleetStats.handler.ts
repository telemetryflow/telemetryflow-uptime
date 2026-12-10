import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetFleetStatsQuery, GetFleetStatsByTypeQuery, GetFleetStatsBySiteQuery } from '../queries/GetFleetStats.query';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';

@QueryHandler(GetFleetStatsQuery)
export class GetFleetStatsHandler implements IQueryHandler<GetFleetStatsQuery> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(query: GetFleetStatsQuery) {
    const [byStatus, byType] = await Promise.all([
      this.repo.countByStatus(query.organizationId),
      this.repo.countByType(query.organizationId),
    ]);

    const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
    return { total, byStatus, byType };
  }
}

@QueryHandler(GetFleetStatsByTypeQuery)
export class GetFleetStatsByTypeHandler implements IQueryHandler<GetFleetStatsByTypeQuery> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(query: GetFleetStatsByTypeQuery) {
    return this.repo.countByType(query.organizationId);
  }
}

@QueryHandler(GetFleetStatsBySiteQuery)
export class GetFleetStatsBySiteHandler implements IQueryHandler<GetFleetStatsBySiteQuery> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(query: GetFleetStatsBySiteQuery) {
    const result = await this.repo.findAll({ organizationId: query.organizationId, limit: 1000 });
    const bySite: Record<string, number> = {};
    for (const device of result.items) {
      const site = device.site ?? 'unassigned';
      bySite[site] = (bySite[site] ?? 0) + 1;
    }
    return bySite;
  }
}
