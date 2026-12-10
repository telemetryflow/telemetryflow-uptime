import { Injectable, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { DynamoDBTableEntity } from '../entities/DynamoDBTable.entity';
import { DynamoDBTableMapper } from '../mappers/DynamoDBTableMapper';
import { IDynamoDBTableRepository } from '../../../domain/repositories/IDynamoDBTableRepository';
import { DynamoDBTable } from '../../../domain/aggregates/DynamoDBTable';
import { DYNAMODB_TABLE_REPOSITORY } from '../../../domain/repositories';

@Injectable()
export class DynamoDBTableRepositoryImpl implements IDynamoDBTableRepository {
  constructor(
    @InjectRepository(DynamoDBTableEntity)
    private readonly repo: Repository<DynamoDBTableEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<DynamoDBTable | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return DynamoDBTableMapper.toDomain(entity);
  }

  async findAll(organizationId: string, filters?: {
    region?: string;
    instanceId?: string;
    billingMode?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: DynamoDBTable[]; total: number }> {
    const qb = this.repo.createQueryBuilder('t')
      .where('t.organization_id = :orgId', { orgId: organizationId })
      .andWhere('t.deleted_at IS NULL');

    if (filters?.region) qb.andWhere('t.region = :region', { region: filters.region });
    if (filters?.instanceId) qb.andWhere('t.instance_id = :instanceId', { instanceId: filters.instanceId });
    if (filters?.billingMode) qb.andWhere('t.billing_mode = :billingMode', { billingMode: filters.billingMode });

    const page = filters?.page ?? 1;
    const pageSize = filters?.pageSize ?? 20;
    qb.orderBy('t.name', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    const [entities, total] = await qb.getManyAndCount();
    return {
      items: entities.map((e) => DynamoDBTableMapper.toDomain(e)),
      total,
    };
  }

  async findByInstanceAndName(instanceId: string, region: string, name: string): Promise<DynamoDBTable | null> {
    const entity = await this.repo.findOne({
      where: { instanceId, region, name, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return DynamoDBTableMapper.toDomain(entity);
  }

  async findByInstance(instanceId: string): Promise<DynamoDBTable[]> {
    const entities = await this.repo.find({
      where: { instanceId, deletedAt: IsNull() },
      order: { name: 'ASC' },
    });
    return entities.map((e) => DynamoDBTableMapper.toDomain(e));
  }

  async save(table: DynamoDBTable): Promise<DynamoDBTable> {
    const data = DynamoDBTableMapper.toEntity(table);
    const entity = this.repo.create(data as DynamoDBTableEntity);
    const saved = await this.repo.save(entity);
    return DynamoDBTableMapper.toDomain(saved);
  }

  async softDelete(id: string): Promise<void> {
    // Hard delete to free unique constraint for re-registration
    await this.repo.delete(id);
  }
}
