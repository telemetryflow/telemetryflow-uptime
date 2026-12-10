import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { DatabaseInstanceEntity } from '../entities/DatabaseInstance.entity';
import { DatabaseInstanceTagEntity } from '../entities/DatabaseInstanceTag.entity';
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from '../../../domain/repositories/IDatabaseInstanceRepository';
import { DatabaseInstance } from '../../../domain/aggregates/DatabaseInstance';
import { DatabaseInstanceMapper } from '../mappers/DatabaseInstanceMapper';
import { InstanceStatusEnum } from '../../../domain/value-objects/InstanceStatus';

@Injectable()
export class DatabaseInstanceRepository implements IDatabaseInstanceRepository {
  private readonly logger = new Logger(DatabaseInstanceRepository.name);

  constructor(
    @InjectRepository(DatabaseInstanceEntity)
    private readonly repo: Repository<DatabaseInstanceEntity>,
    @InjectRepository(DatabaseInstanceTagEntity)
    private readonly tagRepo: Repository<DatabaseInstanceTagEntity>,
  ) {}

  async findById(
    id: string,
    organizationId: string,
  ): Promise<DatabaseInstance | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return DatabaseInstanceMapper.toDomain(entity);
  }

  async findByOrgId(organizationId: string): Promise<DatabaseInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => DatabaseInstanceMapper.toDomain(e));
  }

  async findByStatus(
    organizationId: string,
    status: InstanceStatusEnum,
  ): Promise<DatabaseInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, status, deletedAt: IsNull() },
      order: { name: 'ASC' },
    });
    return entities.map((e) => DatabaseInstanceMapper.toDomain(e));
  }

  async findByName(
    organizationId: string,
    name: string,
  ): Promise<DatabaseInstance | null> {
    const entity = await this.repo.findOne({
      where: { organizationId, name, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return DatabaseInstanceMapper.toDomain(entity);
  }

  async save(instance: DatabaseInstance): Promise<DatabaseInstance> {
    const data = DatabaseInstanceMapper.toEntity(instance);
    const entity = this.repo.create(data as DatabaseInstanceEntity);

    const saved = await this.repo.save(entity);
    return DatabaseInstanceMapper.toDomain(saved);
  }

  async delete(id: string): Promise<void> {
    await this.repo.update(id, { deletedAt: new Date() });
  }
}
