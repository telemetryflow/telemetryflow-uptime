import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { ClickHouseInstance } from "../../../domain/entities/clickhouse-instance.entity";
import { IClickHouseInstanceRepository, ClickHouseInstanceFilters } from "../../../domain/repositories/IClickHouseInstanceRepository";
import {
  resolveSortDirection,
  resolveSortProperty,
} from "@/shared/security/safe-sort";

@Injectable()
export class TypeormClickHouseInstanceRepository implements IClickHouseInstanceRepository {
  private readonly logger = new Logger(TypeormClickHouseInstanceRepository.name);

  constructor(
    @InjectRepository(ClickHouseInstance)
    private readonly repo: Repository<ClickHouseInstance>,
  ) {}

  async findById(id: string, organizationId: string): Promise<ClickHouseInstance | null> {
    try {
      return await this.repo.findOne({
        where: { id, organizationId, deletedAt: IsNull() },
      });
    } catch (error) {
      this.logger.error(`Failed to find ClickHouse instance ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findByInstanceId(instanceId: string, organizationId: string): Promise<ClickHouseInstance | null> {
    try {
      return await this.repo.findOne({
        where: { instanceId, organizationId, deletedAt: IsNull() },
      });
    } catch (error) {
      this.logger.error(`Failed to find ClickHouse instance by instanceId ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findByOrganization(organizationId: string): Promise<ClickHouseInstance[]> {
    try {
      return await this.repo.find({
        where: { organizationId, deletedAt: IsNull() },
        order: { createdAt: "DESC" },
      });
    } catch (error) {
      this.logger.error(`Failed to find ClickHouse instances for org ${organizationId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findAll(
    organizationId: string,
    filters?: ClickHouseInstanceFilters,
  ): Promise<{ instances: ClickHouseInstance[]; total: number }> {
    try {
      const qb = this.repo.createQueryBuilder("ci")
        .where("ci.organizationId = :organizationId", { organizationId })
        .andWhere("ci.deletedAt IS NULL");

      if (filters?.status) {
        qb.andWhere("ci.status = :status", { status: filters.status });
      }
      if (filters?.clusterName) {
        qb.andWhere("ci.clusterName = :clusterName", { clusterName: filters.clusterName });
      }
      if (filters?.search) {
        qb.andWhere("ci.name ILIKE :search", { search: `%${filters.search}%` });
      }

      const sortBy = resolveSortProperty(this.repo.metadata.columns, filters?.sortBy);
    qb.orderBy(`ci.${sortBy}`, resolveSortDirection(filters?.sortOrder));

      const page = filters?.page ?? 1;
      const pageSize = filters?.pageSize ?? 20;
      qb.skip((page - 1) * pageSize).take(pageSize);

      const [instances, total] = await qb.getManyAndCount();
      return { instances, total };
    } catch (error) {
      this.logger.error(`Failed to list ClickHouse instances: ${error.message}`, error.stack);
      throw error;
    }
  }

  async save(metadata: Partial<ClickHouseInstance>): Promise<ClickHouseInstance> {
    try {
      return await this.repo.save(metadata);
    } catch (error) {
      this.logger.error(`Failed to save ClickHouse instance: ${error.message}`, error.stack);
      throw error;
    }
  }

  async update(id: string, data: Partial<ClickHouseInstance>): Promise<ClickHouseInstance> {
    try {
      await this.repo.update(id, data);
      return await this.repo.findOneOrFail({ where: { id } });
    } catch (error) {
      this.logger.error(`Failed to update ClickHouse instance ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async softDelete(id: string, organizationId: string): Promise<void> {
    try {
      const result = await this.repo.update(
        { id, organizationId, deletedAt: IsNull() },
        { deletedAt: new Date() },
      );
      if (result.affected === 0) {
        throw new NotFoundException(`ClickHouse instance ${id} not found`);
      }
    } catch (error) {
      this.logger.error(`Failed to soft-delete ClickHouse instance ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async updateLastSeen(id: string): Promise<void> {
    try {
      await this.repo.update(id, { lastSeenAt: new Date() } as any);
    } catch (error) {
      this.logger.error(`Failed to update lastSeen for ClickHouse instance ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async updateStatus(id: string, status: string): Promise<void> {
    try {
      await this.repo.update(id, { status } as any);
    } catch (error) {
      this.logger.error(`Failed to update status for ClickHouse instance ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }
}
