import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Like, FindOptionsWhere } from "typeorm";
import { KubernetesDeployment } from "../../domain/entities/KubernetesDeployment";
import {
  IDeploymentRepository,
  DeploymentFilter,
  DeploymentPagination,
  DeploymentListResult,
} from "../../domain/repositories/IDeploymentRepository";
import { KubernetesDeploymentEntity } from "./entities";
import { DeploymentMapper } from "./DeploymentMapper";

@Injectable()
export class DeploymentRepository implements IDeploymentRepository {
  constructor(
    @InjectRepository(KubernetesDeploymentEntity)
    private readonly repository: Repository<KubernetesDeploymentEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesDeployment | null> {
    const entity = await this.repository.findOne({
      where: { id },
    });

    if (!entity) return null;
    return DeploymentMapper.toDomain(entity);
  }

  async findByClusterId(
    clusterId: string,
    pagination: DeploymentPagination,
  ): Promise<DeploymentListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { clusterId },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      deployments: entities.map((e) => DeploymentMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findByNamespaceId(
    namespaceId: string,
    pagination: DeploymentPagination,
  ): Promise<DeploymentListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { namespaceId },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      deployments: entities.map((e) => DeploymentMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findAll(
    filter: DeploymentFilter,
    pagination: DeploymentPagination,
  ): Promise<DeploymentListResult> {
    const where: FindOptionsWhere<KubernetesDeploymentEntity> = {
      clusterId: filter.clusterId,
      organizationId: filter.organizationId,
    };

    if (filter.namespaceId) where.namespaceId = filter.namespaceId;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    // Filter by status if specified (needs post-processing)
    let filteredEntities = entities;
    if (filter.status) {
      filteredEntities = entities.filter((e) => {
        const deployment = DeploymentMapper.toDomain(e);
        return deployment.getHealthStatus() === filter.status;
      });
    }

    return {
      deployments: filteredEntities.map((e) => DeploymentMapper.toDomain(e)),
      total: filter.status ? filteredEntities.length : total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(
        (filter.status ? filteredEntities.length : total) / pagination.limit,
      ),
    };
  }

  async findByName(
    clusterId: string,
    namespaceId: string,
    name: string,
  ): Promise<KubernetesDeployment | null> {
    const entity = await this.repository.findOne({
      where: { clusterId, namespaceId, name },
    });

    if (!entity) return null;
    return DeploymentMapper.toDomain(entity);
  }

  async save(deployment: KubernetesDeployment): Promise<void> {
    const entity = DeploymentMapper.toEntity(deployment);
    await this.repository.save(entity);
  }

  async saveMany(deployments: KubernetesDeployment[]): Promise<void> {
    const entities = deployments.map((d) => DeploymentMapper.toEntity(d));
    await this.repository.save(entities);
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

  async countByNamespaceId(namespaceId: string): Promise<number> {
    return this.repository.count({ where: { namespaceId } });
  }
}
