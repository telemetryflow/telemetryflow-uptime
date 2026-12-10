import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatabaseInstanceEntity } from '../entities/DatabaseInstance.entity';
import { DatabaseInstance } from '../../../domain/aggregates/DatabaseInstance';
import { DatabaseInstanceId } from '../../../domain/value-objects/DatabaseInstanceId';
import {
  IDatabaseInstanceRepository,
  InstanceFilter,
  InstanceListResult,
  InstancePagination,
} from '../../../domain/repositories/IDatabaseInstanceRepository';
import { InstanceMapper } from '../mappers/InstanceMapper';

@Injectable()
export class DatabaseInstanceRepository implements IDatabaseInstanceRepository {
  constructor(
    @InjectRepository(DatabaseInstanceEntity)
    private readonly repo: Repository<DatabaseInstanceEntity>,
  ) {}

  async findById(id: DatabaseInstanceId): Promise<DatabaseInstance | null> {
    const entity = await this.repo.findOne({
      where: { id: id.value },
      relations: ['tags', 'rules'],
    });
    return entity ? InstanceMapper.toDomain(entity) : null;
  }

  async findAll(
    organizationId: string,
    filter: InstanceFilter,
    pagination: InstancePagination,
  ): Promise<InstanceListResult> {
    const qb = this.repo
      .createQueryBuilder('i')
      .leftJoinAndSelect('i.tags', 'tags')
      .leftJoinAndSelect('i.rules', 'rules')
      .where('i.organization_id = :organizationId', { organizationId })
      .andWhere('i.deleted_at IS NULL');

    if (filter.type?.length) {
      qb.andWhere('i.type IN (:...types)', { types: filter.type });
    }
    if (filter.provider?.length) {
      qb.andWhere('i.provider IN (:...providers)', { providers: filter.provider });
    }
    if (filter.status?.length) {
      qb.andWhere('i.status IN (:...statuses)', { statuses: filter.status });
    }
    if (filter.environment) {
      qb.andWhere('i.environment = :environment', { environment: filter.environment });
    }
    if (filter.search) {
      qb.andWhere(
        '(i.name ILIKE :search OR i.display_name ILIKE :search OR i.host ILIKE :search)',
        { search: `%${filter.search}%` },
      );
    }
    if (filter.tags && Object.keys(filter.tags).length > 0) {
      Object.entries(filter.tags).forEach(([key, value], index) => {
        const alias = `tag_${index}`;
        qb.innerJoin(
          'database_instance_tags',
          alias,
          `${alias}.instance_id = i.id AND ${alias}.key = :key_${index} AND ${alias}.value = :val_${index}`,
          { [`key_${index}`]: key, [`val_${index}`]: value },
        );
      });
    }

    const sortField = pagination.sortBy ?? 'name';
    const sortDir = pagination.sortDir ?? 'ASC';
    const allowedSorts = ['name', 'type', 'status', 'provider', 'last_seen_at', 'created_at'];
    const column = allowedSorts.includes(sortField) ? sortField : 'name';
    qb.orderBy(`i.${column}`, sortDir);

    const page = pagination.page ?? 1;
    const limit = pagination.limit ?? 20;
    qb.skip((page - 1) * limit).take(limit);

    const [entities, total] = await qb.getManyAndCount();
    return {
      instances: entities.map(InstanceMapper.toDomain),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findByOrganization(organizationId: string): Promise<DatabaseInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId },
      relations: ['tags', 'rules'],
    });
    return entities.map(InstanceMapper.toDomain);
  }

  async findByType(organizationId: string, types: string[]): Promise<DatabaseInstance[]> {
    const qb = this.repo
      .createQueryBuilder('i')
      .leftJoinAndSelect('i.tags', 'tags')
      .leftJoinAndSelect('i.rules', 'rules')
      .where('i.organization_id = :organizationId', { organizationId })
      .andWhere('i.type IN (:...types)', { types })
      .andWhere('i.deleted_at IS NULL');
    return (await qb.getMany()).map(InstanceMapper.toDomain);
  }

  async findByHostPortDbType(
    organizationId: string,
    host: string,
    port: number,
    databaseName: string,
    type: string,
  ): Promise<DatabaseInstance | null> {
    // TypeORM with @DeleteDateColumn auto-excludes soft-deleted records,
    // but the DB unique constraint includes deleted rows. Use query builder
    // with explicit deleted_at check to be safe.
    const entity = await this.repo
      .createQueryBuilder('i')
      .where('i.organization_id = :organizationId', { organizationId })
      .andWhere('i.host = :host', { host })
      .andWhere('i.port = :port', { port })
      .andWhere('i.database_name = :databaseName', { databaseName })
      .andWhere('i.type = :type', { type })
      .andWhere('i.deleted_at IS NULL')
      .leftJoinAndSelect('i.tags', 'tags')
      .leftJoinAndSelect('i.rules', 'rules')
      .getOne();
    return entity ? InstanceMapper.toDomain(entity) : null;
  }

  async save(instance: DatabaseInstance): Promise<void> {
    const entity = InstanceMapper.toEntity(instance);
    await this.repo.save(entity);
  }

  async softDelete(id: DatabaseInstanceId): Promise<void> {
    // Use hard delete to free the unique constraint (host+port+db+type) for re-registration.
    // Tags and rules cascade on delete via DB foreign keys.
    await this.repo.delete(id.value);
  }

  async countByType(organizationId: string): Promise<Record<string, number>> {
    const rows = await this.repo
      .createQueryBuilder('i')
      .select('i.type', 'type')
      .addSelect('COUNT(*)', 'count')
      .where('i.organization_id = :organizationId', { organizationId })
      .andWhere('i.deleted_at IS NULL')
      .groupBy('i.type')
      .getRawMany();
    return Object.fromEntries(rows.map((r) => [r.type, Number(r.count)]));
  }

  async countByStatus(organizationId: string): Promise<Record<string, number>> {
    const rows = await this.repo
      .createQueryBuilder('i')
      .select('i.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('i.organization_id = :organizationId', { organizationId })
      .andWhere('i.deleted_at IS NULL')
      .groupBy('i.status')
      .getRawMany();
    return Object.fromEntries(rows.map((r) => [r.status, Number(r.count)]));
  }

  async countByProvider(organizationId: string): Promise<Record<string, number>> {
    const rows = await this.repo
      .createQueryBuilder('i')
      .select('i.provider', 'provider')
      .addSelect('COUNT(*)', 'count')
      .where('i.organization_id = :organizationId', { organizationId })
      .andWhere('i.deleted_at IS NULL')
      .groupBy('i.provider')
      .getRawMany();
    return Object.fromEntries(rows.map((r) => [r.provider, Number(r.count)]));
  }

  async findStaleInstances(threshold: Date): Promise<DatabaseInstance[]> {
    const entities = await this.repo
      .createQueryBuilder('i')
      .leftJoinAndSelect('i.tags', 'tags')
      .leftJoinAndSelect('i.rules', 'rules')
      .where('i.status NOT IN (:...exclude)', { exclude: ['offline', 'maintenance', 'unknown'] })
      .andWhere('i.last_seen_at < :threshold', { threshold })
      .andWhere('i.deleted_at IS NULL')
      .getMany();
    return entities.map(InstanceMapper.toDomain);
  }

  async findExpiredMaintenance(): Promise<DatabaseInstance[]> {
    const entities = await this.repo
      .createQueryBuilder('i')
      .leftJoinAndSelect('i.tags', 'tags')
      .leftJoinAndSelect('i.rules', 'rules')
      .where('i.status = :status', { status: 'maintenance' })
      .andWhere('i.maintenance_until IS NOT NULL')
      .andWhere('i.maintenance_until < NOW()')
      .andWhere('i.deleted_at IS NULL')
      .getMany();
    return entities.map(InstanceMapper.toDomain);
  }

  async findHealthCheckCandidates(): Promise<DatabaseInstance[]> {
    const entities = await this.repo
      .createQueryBuilder('i')
      .leftJoinAndSelect('i.tags', 'tags')
      .leftJoinAndSelect('i.rules', 'rules')
      .where('i.status != :status', { status: 'maintenance' })
      .andWhere('i.deleted_at IS NULL')
      .getMany();
    return entities.map(InstanceMapper.toDomain);
  }
}
