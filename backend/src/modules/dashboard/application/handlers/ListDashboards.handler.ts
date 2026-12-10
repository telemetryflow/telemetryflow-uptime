import { Inject } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import {
  Dashboard,
  DashboardLayout,
  TimeRange,
  DASHBOARD_REPOSITORY,
  IDashboardRepository,
} from "../../domain";
import { CacheService } from "@/shared/cache/cache.service";
import { ListDashboardsQuery } from "../queries";

export interface DashboardListItemDto {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  description?: string;
  layout: DashboardLayout;
  widgetCount: number;
  timeRange: TimeRange;
  tags: string[];
  isPublic: boolean;
  isFavorite: boolean;
  version: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListDashboardsResult {
  items: DashboardListItemDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function mapDashboardToListItem(dashboard: Dashboard): DashboardListItemDto {
  return {
    id: dashboard.getId(),
    organizationId: dashboard.getOrganizationId(),
    workspaceId: dashboard.getWorkspaceId(),
    name: dashboard.getName(),
    description: dashboard.getDescription(),
    layout: dashboard.getLayout(),
    widgetCount: dashboard.getWidgets().length,
    timeRange: dashboard.getTimeRange(),
    tags: dashboard.getTags(),
    isPublic: dashboard.isPublic(),
    isFavorite: dashboard.isFavorite(),
    version: dashboard.getVersion(),
    createdBy: dashboard.getCreatedBy(),
    createdAt: dashboard.getCreatedAt(),
    updatedAt: dashboard.getUpdatedAt(),
  };
}

@QueryHandler(ListDashboardsQuery)
export class ListDashboardsHandler implements IQueryHandler<ListDashboardsQuery> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly cacheService: CacheService,
  ) {}

  async execute(query: ListDashboardsQuery): Promise<ListDashboardsResult> {
    const cacheKey = `dashboard:list:${query.organizationId}:${query.page}:${query.pageSize}:${query.search || ""}:${query.tags?.join(",") || ""}`;
    return this.cacheService.getOrSet(cacheKey, () => this.fetchDashboards(query), { ttl: 60 });
  }

  private async fetchDashboards(query: ListDashboardsQuery): Promise<ListDashboardsResult> {
    const { items, total } = await this.dashboardRepository.findByOrganization(
      query.organizationId,
      {
        page: query.page,
        pageSize: query.pageSize,
        tags: query.tags,
        isPublic: query.isPublic,
        isFavorite: query.isFavorite,
        search: query.search,
        createdBy: query.createdBy,
      },
    );

    return {
      items: items.map(mapDashboardToListItem),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }
}
