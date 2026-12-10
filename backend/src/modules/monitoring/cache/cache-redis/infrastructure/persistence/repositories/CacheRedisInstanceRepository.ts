import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { CacheRedisInstanceEntity } from '../entities/CacheRedisInstance.entity';
import {
  ICacheRedisInstanceRepository,
} from '../../../domain/repositories/ICacheRedisInstanceRepository';
import { CacheInstance } from '../../../domain/aggregates/CacheInstance';

@Injectable()
export class CacheRedisInstanceRepository
  implements ICacheRedisInstanceRepository
{
  private readonly logger = new Logger(CacheRedisInstanceRepository.name);

  constructor(
    @InjectRepository(CacheRedisInstanceEntity)
    private readonly repo: Repository<CacheRedisInstanceEntity>,
  ) {}

  async findById(
    id: string,
    organizationId: string,
  ): Promise<CacheInstance | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findByOrgId(organizationId: string): Promise<CacheInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findAllActive(): Promise<CacheInstance[]> {
    const entities = await this.repo.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findByName(
    organizationId: string,
    name: string,
  ): Promise<CacheInstance | null> {
    const entity = await this.repo.findOne({
      where: { organizationId, name, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async save(instance: CacheInstance): Promise<CacheInstance> {
    const data = this.toEntity(instance);
    const entity = this.repo.create(data as CacheRedisInstanceEntity);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async delete(id: string): Promise<void> {
    await this.repo.update(id, { deletedAt: new Date() });
  }

  // ---------------------------------------------------------------------------
  // Mappers
  // ---------------------------------------------------------------------------

  private toDomain(entity: CacheRedisInstanceEntity): CacheInstance {
    return CacheInstance.reconstitute({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      host: entity.host,
      port: entity.port,
      status: entity.status,
      connectionConfig: (entity.connectionConfig ?? {}) as Record<
        string,
        unknown
      >,
      lastSeenAt: entity.lastSeenAt,
      metadata: entity.metadata ?? undefined,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      tenantId: entity.tenantId ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  private toEntity(instance: CacheInstance): Partial<CacheRedisInstanceEntity> {
    return {
      id: instance.id.toString(),
      name: instance.name,
      type: instance.type,
      host: instance.host,
      port: instance.port,
      status: instance.status,
      connectionConfig: instance.connectionConfig as Record<string, unknown>,
      lastSeenAt: instance.lastSeenAt,
      metadata: instance.metadata,
      organizationId: instance.organizationId,
      workspaceId: instance.workspaceId,
      tenantId: instance.tenantId,
      createdAt: instance.createdAt,
      updatedAt: instance.updatedAt,
      deletedAt: instance.deletedAt,
    };
  }
}
