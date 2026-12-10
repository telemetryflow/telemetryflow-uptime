import { Inject, NotFoundException } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import {
  Dashboard,
  DashboardLayout,
  TimeRange,
  DASHBOARD_REPOSITORY,
  IDashboardRepository,
  WidgetConfigProps,
  DashboardVariableProps,
} from "../../domain";
import { GetDashboardQuery, GetDashboardByTokenQuery } from "../queries";

export interface DashboardDto {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  description?: string;
  layout: DashboardLayout;
  widgets: WidgetConfigProps[];
  variables: DashboardVariableProps[];
  timeRange: TimeRange;
  refreshInterval: number;
  tags: string[];
  isPublic: boolean;
  publicToken?: string;
  isFavorite: boolean;
  version: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

function mapDashboardToDto(dashboard: Dashboard): DashboardDto {
  return {
    id: dashboard.getId(),
    organizationId: dashboard.getOrganizationId(),
    workspaceId: dashboard.getWorkspaceId(),
    name: dashboard.getName(),
    description: dashboard.getDescription(),
    layout: dashboard.getLayout(),
    widgets: dashboard.getWidgets(),
    variables: dashboard.getVariables(),
    timeRange: dashboard.getTimeRange(),
    refreshInterval: dashboard.getRefreshInterval(),
    tags: dashboard.getTags(),
    isPublic: dashboard.isPublic(),
    publicToken: dashboard.getPublicToken(),
    isFavorite: dashboard.isFavorite(),
    version: dashboard.getVersion(),
    createdBy: dashboard.getCreatedBy(),
    createdAt: dashboard.getCreatedAt(),
    updatedAt: dashboard.getUpdatedAt(),
  };
}

@QueryHandler(GetDashboardQuery)
export class GetDashboardHandler implements IQueryHandler<GetDashboardQuery> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
  ) {}

  async execute(query: GetDashboardQuery): Promise<DashboardDto> {
    const dashboard = await this.dashboardRepository.findById(query.id);

    if (!dashboard) {
      throw new NotFoundException(`Dashboard not found: ${query.id}`);
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== query.organizationId) {
      throw new NotFoundException(`Dashboard not found: ${query.id}`);
    }

    return mapDashboardToDto(dashboard);
  }
}

@QueryHandler(GetDashboardByTokenQuery)
export class GetDashboardByTokenHandler implements IQueryHandler<GetDashboardByTokenQuery> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
  ) {}

  async execute(query: GetDashboardByTokenQuery): Promise<DashboardDto> {
    const dashboard = await this.dashboardRepository.findByPublicToken(
      query.token,
    );

    if (!dashboard) {
      throw new NotFoundException("Public dashboard not found");
    }

    if (!dashboard.isPublic()) {
      throw new NotFoundException("Public dashboard not found");
    }

    return mapDashboardToDto(dashboard);
  }
}
