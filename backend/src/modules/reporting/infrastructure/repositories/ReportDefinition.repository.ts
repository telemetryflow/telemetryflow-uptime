import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReportDefinitionEntity } from '../entities';
import { ReportDefinition } from '../../domain/aggregates';
import {
  IReportDefinitionRepository,
  FindReportDefinitionsOptions,
} from '../../domain/repositories';
import {
  ReportType,
  ReportSchedule,
  ReportFormat,
  ScheduleConfig,
} from '../../domain/value-objects';
import { ReportSectionConfig } from '../../domain/aggregates/ReportDefinition';

@Injectable()
export class ReportDefinitionRepository implements IReportDefinitionRepository {
  constructor(
    @InjectRepository(ReportDefinitionEntity)
    private readonly repository: Repository<ReportDefinitionEntity>,
  ) {}

  async findById(id: string): Promise<ReportDefinition | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByOrganization(
    organizationId: string,
    options: FindReportDefinitionsOptions = {},
  ): Promise<{ data: ReportDefinition[]; total: number }> {
    const {
      page = 1,
      pageSize = 20,
      type,
      schedule,
      enabled,
      search,
    } = options;

    const queryBuilder = this.repository
      .createQueryBuilder('definition')
      .where('definition.organization_id = :organizationId', {
        organizationId,
      });

    if (type) {
      queryBuilder.andWhere('definition.type = :type', { type });
    }

    if (schedule) {
      queryBuilder.andWhere('definition.schedule = :schedule', { schedule });
    }

    if (enabled !== undefined) {
      queryBuilder.andWhere('definition.enabled = :enabled', { enabled });
    }

    if (search) {
      queryBuilder.andWhere(
        '(definition.name ILIKE :search OR definition.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const [entities, total] = await queryBuilder
      .orderBy('definition.created_at', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      data: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async findEnabledBySchedule(schedule: string): Promise<ReportDefinition[]> {
    const entities = await this.repository.find({
      where: { enabled: true, schedule },
    });
    return entities.map((entity) => this.toDomain(entity));
  }

  async save(definition: ReportDefinition): Promise<void> {
    const entity = this.toEntity(definition);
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
      .createQueryBuilder('definition')
      .where('definition.organization_id = :organizationId', {
        organizationId,
      })
      .andWhere('definition.name = :name', { name });

    if (excludeId) {
      queryBuilder.andWhere('definition.id != :excludeId', { excludeId });
    }

    const count = await queryBuilder.getCount();
    return count > 0;
  }

  private toDomain(entity: ReportDefinitionEntity): ReportDefinition {
    return ReportDefinition.reconstitute({
      id: entity.id,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      name: entity.name,
      description: entity.description ?? undefined,
      type: entity.type as ReportType,
      sections: entity.sections as ReportSectionConfig[],
      schedule: entity.schedule as ReportSchedule,
      scheduleConfig: entity.scheduleConfig as unknown as ScheduleConfig | undefined,
      format: entity.format as ReportFormat,
      recipients: entity.recipients as string[],
      notificationChannelIds: (entity.notificationChannelIds as string[]) || [],
      filters: entity.filters,
      enabled: entity.enabled,
      createdBy: entity.createdBy,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(definition: ReportDefinition): ReportDefinitionEntity {
    const entity = new ReportDefinitionEntity();
    entity.id = definition.getId();
    entity.organizationId = definition.getOrganizationId();
    entity.workspaceId = definition.getWorkspaceId() ?? null;
    entity.name = definition.getName();
    entity.description = definition.getDescription() ?? null;
    entity.type = definition.getType();
    entity.sections = definition.getSections();
    entity.schedule = definition.getSchedule();
    entity.scheduleConfig = (definition.getScheduleConfig() ?? {}) as Record<string, unknown>;
    entity.format = definition.getFormat();
    entity.recipients = definition.getRecipients();
    entity.notificationChannelIds = definition.getNotificationChannelIds();
    entity.filters = definition.getFilters();
    entity.enabled = definition.isEnabled();
    entity.createdBy = definition.getCreatedBy();
    entity.createdAt = definition.getCreatedAt();
    entity.updatedAt = definition.getUpdatedAt();
    return entity;
  }
}
