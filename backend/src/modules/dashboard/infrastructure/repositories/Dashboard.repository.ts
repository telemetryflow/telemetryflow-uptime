import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { DashboardEntity } from "../entities/Dashboard.entity";
import {
  Dashboard,
  DashboardId,
  DashboardLayout,
  DashboardLayoutType,
  TimeRange,
  WidgetConfigProps,
  DashboardVariableProps,
  IDashboardRepository,
  FindDashboardsOptions,
} from "../../domain";

@Injectable()
export class DashboardRepository implements IDashboardRepository {
  constructor(
    @InjectRepository(DashboardEntity)
    private readonly repository: Repository<DashboardEntity>,
  ) {}

  async findById(id: string): Promise<Dashboard | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByPublicToken(token: string): Promise<Dashboard | null> {
    const entity = await this.repository.findOne({
      where: { publicToken: token },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByExportToken(token: string): Promise<Dashboard | null> {
    const entity = await this.repository.findOne({
      where: { exportToken: token },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByOrganization(
    organizationId: string,
    options: FindDashboardsOptions = {},
  ): Promise<{ items: Dashboard[]; total: number }> {
    const {
      page = 1,
      pageSize = 20,
      tags,
      isPublic,
      isFavorite,
      search,
      createdBy,
    } = options;

    const queryBuilder = this.repository
      .createQueryBuilder("dashboard")
      .where("dashboard.organization_id = :organizationId", { organizationId });

    if (tags && tags.length > 0) {
      queryBuilder.andWhere("dashboard.tags && :tags", { tags });
    }

    if (isPublic !== undefined) {
      queryBuilder.andWhere("dashboard.is_public = :isPublic", { isPublic });
    }

    if (isFavorite !== undefined) {
      queryBuilder.andWhere("dashboard.is_favorite = :isFavorite", {
        isFavorite,
      });
    }

    if (search) {
      queryBuilder.andWhere(
        "(dashboard.name ILIKE :search OR dashboard.description ILIKE :search)",
        { search: `%${search}%` },
      );
    }

    if (createdBy) {
      queryBuilder.andWhere("dashboard.created_by = :createdBy", { createdBy });
    }

    const [entities, total] = await queryBuilder
      .orderBy("dashboard.updated_at", "DESC")
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      items: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async findByWorkspace(workspaceId: string): Promise<Dashboard[]> {
    const entities = await this.repository.find({
      where: { workspaceId },
      order: { updatedAt: "DESC" },
    });
    return entities.map((entity) => this.toDomain(entity));
  }

  async findFavorites(
    organizationId: string,
    _userId: string,
  ): Promise<Dashboard[]> {
    const entities = await this.repository.find({
      where: { organizationId, isFavorite: true },
      order: { updatedAt: "DESC" },
    });
    return entities.map((entity) => this.toDomain(entity));
  }

  async save(dashboard: Dashboard): Promise<void> {
    const entity = this.toEntity(dashboard);
    await this.repository.save(entity);
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async existsByName(
    organizationId: string,
    name: string,
    excludeId?: string,
  ): Promise<boolean> {
    const queryBuilder = this.repository
      .createQueryBuilder("dashboard")
      .where("dashboard.organization_id = :organizationId", { organizationId })
      .andWhere("dashboard.name = :name", { name });

    if (excludeId) {
      queryBuilder.andWhere("dashboard.id != :excludeId", { excludeId });
    }

    const count = await queryBuilder.getCount();
    return count > 0;
  }

  private toDomain(entity: DashboardEntity): Dashboard {
    const layout = entity.layout as DashboardLayout;
    const timeRange = entity.timeRange as TimeRange;

    return Dashboard.reconstitute({
      id: DashboardId.fromString(entity.id),
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      name: entity.name,
      description: entity.description ?? undefined,
      layout: {
        type: (layout.type as DashboardLayoutType) || DashboardLayoutType.GRID,
        columns: layout.columns ?? 24,
      },
      widgets: entity.widgets as WidgetConfigProps[],
      variables: entity.variables as DashboardVariableProps[],
      timeRange: {
        from: timeRange.from || "now-1h",
        to: timeRange.to || "now",
      },
      refreshInterval: entity.refreshInterval,
      tags: entity.tags || [],
      isPublic: entity.isPublic,
      publicToken: entity.publicToken ?? undefined,
      exportToken: entity.exportToken ?? undefined,
      isFavorite: entity.isFavorite,
      version: entity.version,
      createdBy: entity.createdBy,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(dashboard: Dashboard): DashboardEntity {
    const entity = new DashboardEntity();
    entity.id = dashboard.getId();
    entity.organizationId = dashboard.getOrganizationId();
    entity.workspaceId = dashboard.getWorkspaceId() ?? null;
    entity.name = dashboard.getName();
    entity.description = dashboard.getDescription() ?? null;
    entity.layout = dashboard.getLayout();
    entity.widgets = dashboard.getWidgets();
    entity.variables = dashboard.getVariables();
    entity.timeRange = dashboard.getTimeRange();
    entity.refreshInterval = dashboard.getRefreshInterval();
    entity.tags = dashboard.getTags();
    entity.isPublic = dashboard.isPublic();
    entity.publicToken = dashboard.getPublicToken() ?? null;
    entity.exportToken = dashboard.getExportToken() ?? null;
    entity.isFavorite = dashboard.isFavorite();
    entity.version = dashboard.getVersion();
    entity.createdBy = dashboard.getCreatedBy();
    entity.createdAt = dashboard.getCreatedAt();
    entity.updatedAt = dashboard.getUpdatedAt();
    return entity;
  }
}
