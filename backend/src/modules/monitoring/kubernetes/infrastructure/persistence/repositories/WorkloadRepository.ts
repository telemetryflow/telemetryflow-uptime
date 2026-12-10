import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, FindOptionsWhere, Like } from "typeorm";
import { KubernetesWorkload } from "../../../domain/entities/KubernetesWorkload";
import {
  IWorkloadRepository,
  WorkloadFilter,
  WorkloadPagination,
  WorkloadListResult,
} from "../../../domain/repositories/IWorkloadRepository";
import { KubernetesWorkloadEntity } from "../entities";
import { WorkloadMapper } from "../WorkloadMapper";

@Injectable()
export class WorkloadRepository implements IWorkloadRepository {
  constructor(
    @InjectRepository(KubernetesWorkloadEntity)
    private readonly repository: Repository<KubernetesWorkloadEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesWorkload | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return WorkloadMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesWorkload[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { kind: "ASC", name: "ASC" },
    });
    return entities.map((e) => WorkloadMapper.toDomain(e));
  }

  async findAll(
    filter: WorkloadFilter,
    pagination: WorkloadPagination,
  ): Promise<WorkloadListResult> {
    const where: FindOptionsWhere<KubernetesWorkloadEntity> = {
      clusterId: filter.clusterId,
    };
    if (filter.organizationId) where.organizationId = filter.organizationId;
    if (filter.namespaceId) where.namespaceId = filter.namespaceId;
    if (filter.kind) where.kind = filter.kind;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { kind: "ASC", name: "ASC" },
    });

    return {
      workloads: entities.map((e) => WorkloadMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(workload: KubernetesWorkload): Promise<void> {
    await this.repository.save(WorkloadMapper.toEntity(workload));
  }

  async saveMany(workloads: KubernetesWorkload[]): Promise<void> {
    // Chunked inserts: keep multi-row upserts below the Postgres
    // bind-parameter limit on large clusters (2000+ workloads per sync).
    const CHUNK_SIZE = 500;
    const entities = workloads.map((w) => WorkloadMapper.toEntity(w));
    for (let i = 0; i < entities.length; i += CHUNK_SIZE) {
      await this.repository.save(entities.slice(i, i + CHUNK_SIZE));
    }
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }

  async deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.repository.delete(ids);
  }

  async deleteByClusterId(clusterId: string): Promise<void> {
    await this.repository.delete({ clusterId });
  }

  async deleteByNamespaceId(namespaceId: string): Promise<void> {
    await this.repository.delete({ namespaceId });
  }

  async countByClusterId(clusterId: string): Promise<number> {
    return this.repository.count({ where: { clusterId } });
  }
}
