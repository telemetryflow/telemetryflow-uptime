import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RumAppEntity } from '../entities/RumApp.entity';
import {
  RumApp,
  RumAppId,
  IRumAppRepository,
  RumAppListOptions,
  PaginatedRumApps,
} from '../../domain';

/**
 * PostgreSQL implementation of IRumAppRepository (TypeORM). All org-scoped reads take the
 * organization id from the caller (resolved from the JWT), never the request body.
 */
@Injectable()
export class RumAppRepository implements IRumAppRepository {
  constructor(
    @InjectRepository(RumAppEntity)
    private readonly repository: Repository<RumAppEntity>,
  ) {}

  async save(app: RumApp): Promise<void> {
    const entity = this.toEntity(app);
    await this.repository.save(entity);
  }

  async findById(id: string, organizationId: string): Promise<RumApp | null> {
    const entity = await this.repository.findOne({
      where: { id, organizationId },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByPublicKey(publicKey: string): Promise<RumApp | null> {
    const entity = await this.repository.findOne({ where: { publicKey } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByName(
    name: string,
    organizationId: string,
  ): Promise<RumApp | null> {
    const entity = await this.repository.findOne({
      where: { name, organizationId },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByOrganization(
    organizationId: string,
    options: RumAppListOptions = {},
  ): Promise<PaginatedRumApps> {
    const { page = 1, pageSize = 20, isActive, search } = options;

    const queryBuilder = this.repository
      .createQueryBuilder('rum_app')
      .where('rum_app.organization_id = :organizationId', { organizationId });

    if (isActive !== undefined) {
      queryBuilder.andWhere('rum_app.is_active = :isActive', { isActive });
    }

    if (search) {
      queryBuilder.andWhere('rum_app.name ILIKE :search', {
        search: `%${search}%`,
      });
    }

    const [entities, total] = await queryBuilder
      .orderBy('rum_app.created_at', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      items: entities.map((entity) => this.toDomain(entity)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async existsByName(
    organizationId: string,
    name: string,
  ): Promise<boolean> {
    const count = await this.repository.count({
      where: { organizationId, name },
    });
    return count > 0;
  }

  async softDelete(id: string, organizationId: string): Promise<void> {
    await this.repository.update(
      { id, organizationId },
      { isActive: false, deletedAt: new Date() },
    );
  }

  private toDomain(entity: RumAppEntity): RumApp {
    return RumApp.reconstitute({
      id: RumAppId.fromString(entity.id),
      organizationId: entity.organizationId,
      name: entity.name,
      publicKey: entity.publicKey,
      originAllowlist: entity.originAllowlist ?? [],
      samplingHeadRate: Number(entity.samplingHeadRate),
      isActive: entity.isActive,
      createdBy: entity.createdBy ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt ?? undefined,
    });
  }

  private toEntity(app: RumApp): RumAppEntity {
    const entity = new RumAppEntity();
    entity.id = app.getId().getValue();
    entity.organizationId = app.getOrganizationId();
    entity.name = app.getName();
    entity.publicKey = app.getPublicKey().getValue();
    entity.originAllowlist = app.getOriginAllowlist().toArray();
    entity.samplingHeadRate = app.getSamplingHeadRate();
    entity.isActive = app.getIsActive();
    entity.createdBy = app.getCreatedBy() ?? null;
    entity.createdAt = app.getCreatedAt();
    entity.updatedAt = app.getUpdatedAt();
    entity.deletedAt = app.getDeletedAt() ?? null;
    return entity;
  }
}
