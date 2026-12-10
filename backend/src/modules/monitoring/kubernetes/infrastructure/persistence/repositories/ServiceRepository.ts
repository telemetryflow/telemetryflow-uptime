import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, FindOptionsWhere, Like } from "typeorm";
import { KubernetesService } from "../../../domain/entities/KubernetesService";
import {
  IKubernetesServiceRepository,
  ServiceFilter,
  ServicePagination,
  ServiceListResult,
} from "../../../domain/repositories/IServiceRepository";
import { KubernetesServiceEntity } from "../entities";
import { ServiceMapper } from "../ServiceMapper";

@Injectable()
export class KubernetesServiceRepository implements IKubernetesServiceRepository {
  constructor(
    @InjectRepository(KubernetesServiceEntity)
    private readonly repository: Repository<KubernetesServiceEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesService | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return ServiceMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesService[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { namespace: "ASC", name: "ASC" },
    });
    return entities.map((e) => ServiceMapper.toDomain(e));
  }

  async findAll(
    filter: ServiceFilter,
    pagination: ServicePagination,
  ): Promise<ServiceListResult> {
    const where: FindOptionsWhere<KubernetesServiceEntity> = {
      clusterId: filter.clusterId,
    };
    if (filter.organizationId) where.organizationId = filter.organizationId;
    if (filter.namespaceId) where.namespaceId = filter.namespaceId;
    if (filter.type) where.type = filter.type;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { namespace: "ASC", name: "ASC" },
    });

    return {
      services: entities.map((e) => ServiceMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(service: KubernetesService): Promise<void> {
    await this.repository.save(ServiceMapper.toEntity(service));
  }

  async saveMany(services: KubernetesService[]): Promise<void> {
    await this.repository.save(services.map((s) => ServiceMapper.toEntity(s)));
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
