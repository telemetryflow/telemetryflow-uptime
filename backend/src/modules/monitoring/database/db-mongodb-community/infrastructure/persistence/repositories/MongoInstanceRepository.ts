import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { MongoInstanceEntity } from "../../../domain/entities/mongo-instance.entity";
import { MongoInstanceFilters } from "../../../domain/repositories";
import {
  resolveSortDirection,
  resolveSortProperty,
} from "@/shared/security/safe-sort";

@Injectable()
export class TypeormMongoInstanceRepository {
  constructor(
    @InjectRepository(MongoInstanceEntity)
    private readonly repo: Repository<MongoInstanceEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<MongoInstanceEntity | null> {
    return this.repo.findOne({ where: { id, organizationId } });
  }

  async findAll(
    organizationId: string,
    filters?: MongoInstanceFilters,
  ): Promise<{ instances: MongoInstanceEntity[]; total: number }> {
    const qb = this.repo.createQueryBuilder("inst")
      .where("inst.organizationId = :orgId", { orgId: organizationId });

    if (filters?.status) {
      qb.andWhere("inst.status = :status", { status: filters.status });
    }
    if (filters?.replicaSet) {
      qb.andWhere("inst.replicaSet = :rs", { rs: filters.replicaSet });
    }
    if (filters?.memberState) {
      qb.andWhere("inst.memberState = :ms", { ms: filters.memberState });
    }
    if (filters?.search) {
      qb.andWhere("inst.instanceAddress ILIKE :search", { search: `%${filters.search}%` });
    }

    const sortBy = resolveSortProperty(this.repo.metadata.columns, filters?.sortBy);
    qb.orderBy(`inst.${sortBy}`, resolveSortDirection(filters?.sortOrder));

    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 20;
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [instances, total] = await qb.getManyAndCount();
    return { instances, total };
  }

  async save(instance: Partial<MongoInstanceEntity>): Promise<MongoInstanceEntity> {
    return this.repo.save(instance);
  }

  async update(id: string, data: Partial<MongoInstanceEntity>): Promise<MongoInstanceEntity> {
    await this.repo.update(id, data);
    return this.repo.findOne({ where: { id } });
  }

  async delete(id: string, organizationId: string): Promise<void> {
    await this.repo.delete({ id, organizationId });
  }

  async updateLastSeen(id: string): Promise<void> {
    await this.repo.update(id, { lastSeenAt: new Date() });
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await this.repo.update(id, { status });
  }

  async countByStatus(organizationId: string): Promise<Record<string, number>> {
    const result = await this.repo
      .createQueryBuilder("inst")
      .select("inst.status", "status")
      .addSelect("COUNT(*)", "count")
      .where("inst.organizationId = :orgId", { orgId: organizationId })
      .groupBy("inst.status")
      .getRawMany();

    const map: Record<string, number> = {};
    for (const row of result) {
      map[row.status] = parseInt(row.count, 10);
    }
    return map;
  }
}
