import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListRumAppsQuery } from '../queries';
import { RumAppResponseDto, PaginatedRumAppsResponse } from '../dto';
import { RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';

@QueryHandler(ListRumAppsQuery)
export class ListRumAppsHandler implements IQueryHandler<ListRumAppsQuery> {
  constructor(
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
  ) {}

  async execute(query: ListRumAppsQuery): Promise<PaginatedRumAppsResponse> {
    const result = await this.rumAppRepository.findByOrganization(
      query.organizationId,
      {
        page: query.page,
        pageSize: query.pageSize,
        isActive: query.isActive,
        search: query.search,
      },
    );

    return {
      items: result.items.map((app) => RumAppResponseDto.fromDomain(app)),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    };
  }
}
