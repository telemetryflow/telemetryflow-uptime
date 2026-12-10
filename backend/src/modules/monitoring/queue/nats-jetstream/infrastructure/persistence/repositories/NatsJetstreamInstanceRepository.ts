import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { NatsJetstreamInstanceEntity } from '../entities/NatsJetstreamInstance.entity';
import { INatsJetstreamInstanceRepository } from '../../../domain/repositories/INatsJetstreamInstanceRepository';
import { NatsJetstreamInstance } from '../../../domain/aggregates/NatsJetstreamInstance';

@Injectable()
export class NatsJetstreamInstanceRepository implements INatsJetstreamInstanceRepository {
  private readonly logger = new Logger(NatsJetstreamInstanceRepository.name);

  constructor(
    @InjectRepository(NatsJetstreamInstanceEntity)
    private readonly repo: Repository<NatsJetstreamInstanceEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<NatsJetstreamInstance | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findByOrgId(organizationId: string): Promise<NatsJetstreamInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findAllActive(): Promise<NatsJetstreamInstance[]> {
    const entities = await this.repo.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findByName(organizationId: string, name: string): Promise<NatsJetstreamInstance | null> {
    const entity = await this.repo.findOne({
      where: { organizationId, name, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async save(instance: NatsJetstreamInstance): Promise<NatsJetstreamInstance> {
    const data = this.toEntity(instance);
    const entity = this.repo.create(data as NatsJetstreamInstanceEntity);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async delete(id: string): Promise<void> {
    await this.repo.update(id, { deletedAt: new Date() });
  }

  // ---------------------------------------------------------------------------
  // Mappers
  // ---------------------------------------------------------------------------

  private toDomain(entity: NatsJetstreamInstanceEntity): NatsJetstreamInstance {
    return NatsJetstreamInstance.reconstitute({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      host: entity.host,
      port: entity.port,
      status: entity.status,
      connectionConfig: (entity.connectionConfig ?? {}) as Record<string, unknown>,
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

  private toEntity(instance: NatsJetstreamInstance): Partial<NatsJetstreamInstanceEntity> {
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
