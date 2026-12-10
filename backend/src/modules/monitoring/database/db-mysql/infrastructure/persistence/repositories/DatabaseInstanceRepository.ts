import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  IDatabaseInstanceRepository,
  InstanceFilters,
} from "../../../domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstance } from "../../../domain/aggregates/DatabaseInstance";
import { DatabaseInstanceEntity } from "../entities/DatabaseInstance.entity";
import { InstanceMapper } from "../mappers/InstanceMapper";

@Injectable()
export class DatabaseInstanceRepository implements IDatabaseInstanceRepository {
  constructor(
    @InjectRepository(DatabaseInstanceEntity)
    private readonly repo: Repository<DatabaseInstanceEntity>,
  ) {}

  async findById(
    id: string,
    organizationId: string,
  ): Promise<DatabaseInstance | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: null as any },
    });
    return entity ? InstanceMapper.toDomain(entity) : null;
  }

  async findAll(
    organizationId: string,
    filters?: InstanceFilters,
  ): Promise<{ instances: DatabaseInstance[]; total: number }> {
    const qb = this.repo
      .createQueryBuilder("i")
      .where("i.organization_id = :orgId", { orgId: organizationId })
      .andWhere("i.deleted_at IS NULL");

    if (filters?.status)
      qb.andWhere("i.status = :status", { status: filters.status });
    if (filters?.type) qb.andWhere("i.type = :type", { type: filters.type });
    if (filters?.search)
      qb.andWhere("(i.name ILIKE :search OR i.host ILIKE :search)", {
        search: `%${filters.search}%`,
      });

    const total = await qb.getCount();
    const page = filters?.page ?? 1;
    const pageSize = filters?.pageSize ?? 20;
    qb.orderBy("i.created_at", "DESC")
      .skip((page - 1) * pageSize)
      .take(pageSize);

    const entities = await qb.getMany();
    return {
      instances: entities.map((e) => InstanceMapper.toDomain(e)),
      total,
    };
  }

  async findByOrganization(
    organizationId: string,
  ): Promise<DatabaseInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, deletedAt: null as any },
    });
    return entities.map((e) => InstanceMapper.toDomain(e));
  }

  async save(instance: DatabaseInstance): Promise<DatabaseInstance> {
    const data = InstanceMapper.toEntity(instance);
    const entity = this.repo.create(data);
    const saved = await this.repo.save(entity);
    return InstanceMapper.toDomain(saved);
  }

  async softDelete(id: string, organizationId: string): Promise<void> {
    // Hard delete to free unique constraint for re-registration
    await this.repo.delete({ id, organizationId } as any);
  }

  async updateLastSeen(id: string): Promise<void> {
    await this.repo.update(id, { lastSeenAt: new Date() });
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await this.repo.update(id, { status, updatedAt: new Date() });
  }
}
