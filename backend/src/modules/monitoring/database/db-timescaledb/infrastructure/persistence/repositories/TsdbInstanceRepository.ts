import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { TsdbInstanceEntity } from "../entities/TsdbInstance.entity";
import { TsdbInstanceFilters, ITsdbInstanceRepository } from "../../../domain/repositories";
import {
  resolveSortDirection,
  resolveSortProperty,
} from "@/shared/security/safe-sort";

@Injectable()
export class TsdbInstanceRepository implements ITsdbInstanceRepository {
  constructor(
    @InjectRepository(TsdbInstanceEntity)
    private readonly repo: Repository<TsdbInstanceEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<TsdbInstanceEntity | null> {
    return this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
      relations: ["hypertableSnapshots", "jobSnapshots"],
    });
  }

  async findAll(
    organizationId: string,
    filters?: TsdbInstanceFilters,
  ): Promise<{ instances: TsdbInstanceEntity[]; total: number }> {
    const qb = this.repo
      .createQueryBuilder("i")
      .where("i.organization_id = :orgId", { orgId: organizationId })
      .andWhere("i.deleted_at IS NULL");

    if (filters?.status) {
      qb.andWhere("i.status = :status", { status: filters.status });
    }
    if (filters?.search) {
      qb.andWhere("(i.name ILIKE :search OR i.host ILIKE :search)", {
        search: `%${filters.search}%`,
      });
    }

    const sortBy = resolveSortProperty(this.repo.metadata.columns, filters?.sortBy);
    qb.orderBy(`i.${sortBy}`, resolveSortDirection(filters?.sortOrder));

    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 20;
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [instances, total] = await qb.getManyAndCount();
    return { instances, total };
  }

  async save(instance: Partial<TsdbInstanceEntity>): Promise<TsdbInstanceEntity> {
    return this.repo.save(instance);
  }

  async update(id: string, data: Partial<TsdbInstanceEntity>): Promise<TsdbInstanceEntity> {
    await this.repo.update(id, data as any);
    return this.repo.findOne({ where: { id } });
  }

  async softDelete(id: string, organizationId: string): Promise<void> {
    // Hard delete to free unique constraint for re-registration
    await this.repo.delete({ id, organizationId } as any);
  }

  async updateLastSeen(id: string): Promise<void> {
    await this.repo.update(id, { lastSeenAt: new Date() } as any);
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await this.repo.update(id, { status, updatedAt: new Date() } as any);
  }
}
