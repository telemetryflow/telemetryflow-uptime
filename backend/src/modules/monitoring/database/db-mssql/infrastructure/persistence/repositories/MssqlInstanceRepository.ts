import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { MssqlInstanceEntity } from "../../../domain/entities/mssql-instance.entity";
import { IMssqlInstanceRepository } from "../../../domain/repositories/index";
import {
  resolveSortDirection,
  resolveSortProperty,
} from "@/shared/security/safe-sort";

@Injectable()
export class TypeormMssqlInstanceRepository implements IMssqlInstanceRepository {
  constructor(
    @InjectRepository(MssqlInstanceEntity)
    private readonly repo: Repository<MssqlInstanceEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<MssqlInstanceEntity | null> {
    return this.repo.findOne({ where: { id, organizationId } } as any);
  }

  async findAll(organizationId: string, options?: {
    status?: string;
    edition?: string;
    search?: string;
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: "ASC" | "DESC";
  }): Promise<{ instances: MssqlInstanceEntity[]; total: number }> {
    const qb = this.repo.createQueryBuilder("i")
      .where("i.organization_id = :orgId", { orgId: organizationId })
      .andWhere("i.deleted_at IS NULL");

    if (options?.status) {
      qb.andWhere("i.status = :status", { status: options.status });
    }
    if (options?.edition) {
      qb.andWhere("i.edition ILIKE :edition", { edition: `%${options.edition}%` });
    }
    if (options?.search) {
      qb.andWhere("(i.name ILIKE :search OR i.host ILIKE :search OR i.display_name ILIKE :search)", { search: `%${options.search}%` });
    }

    const sortBy = resolveSortProperty(this.repo.metadata.columns, options?.sortBy);
    qb.orderBy(`i.${sortBy}`, resolveSortDirection(options?.sortOrder));

    const page = options?.page || 1;
    const pageSize = options?.pageSize || 20;
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [instances, total] = await qb.getManyAndCount();
    return { instances, total };
  }

  async findByHostPortInstance(organizationId: string, host: string, port: number, instanceName?: string): Promise<MssqlInstanceEntity | null> {
    const where: any = { organizationId, host, port };
    if (instanceName) where.instanceName = instanceName;
    return this.repo.findOne({ where } as any);
  }

  async save(instance: Partial<MssqlInstanceEntity>): Promise<MssqlInstanceEntity> {
    return this.repo.save(instance as MssqlInstanceEntity);
  }

  async softDelete(id: string, organizationId: string): Promise<boolean> {
    // Hard delete to free unique constraint for re-registration
    const result = await this.repo.delete({ id, organizationId } as any);
    return (result.affected ?? 0) > 0;
  }

  async countByStatus(organizationId: string): Promise<Record<string, number>> {
    const results = await this.repo
      .createQueryBuilder("i")
      .select("i.status", "status")
      .addSelect("COUNT(*)", "count")
      .where("i.organization_id = :orgId", { orgId: organizationId })
      .andWhere("i.deleted_at IS NULL")
      .groupBy("i.status")
      .getRawMany();

    const counts: Record<string, number> = {};
    for (const row of results) {
      counts[row.status] = parseInt(row.count, 10);
    }
    return counts;
  }}
