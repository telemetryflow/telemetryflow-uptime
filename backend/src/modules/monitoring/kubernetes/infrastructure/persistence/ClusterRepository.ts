import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, Like } from "typeorm";
import { KubernetesCluster } from "../../domain/aggregates";
import { ClusterId } from "../../domain/value-objects";
import {
  IClusterRepository,
  ClusterFilter,
  ClusterPagination,
  ClusterListResult,
} from "../../domain/repositories";
import { KubernetesClusterEntity } from "./entities";
import { ClusterMapper } from "./ClusterMapper";

@Injectable()
export class ClusterRepository implements IClusterRepository {
  constructor(
    @InjectRepository(KubernetesClusterEntity)
    private readonly repository: Repository<KubernetesClusterEntity>,
  ) {}

  async findById(id: ClusterId): Promise<KubernetesCluster | null> {
    const entity = await this.repository.findOne({
      where: { id: id.getValue(), deletedAt: IsNull() },
    });

    if (!entity) return null;
    return ClusterMapper.toDomain(entity);
  }

  async findByName(
    name: string,
    organizationId: string,
  ): Promise<KubernetesCluster | null> {
    const entity = await this.repository.findOne({
      where: { name, organizationId, deletedAt: IsNull() },
    });

    if (!entity) return null;
    return ClusterMapper.toDomain(entity);
  }

  async findAll(
    filter: ClusterFilter,
    pagination: ClusterPagination,
  ): Promise<ClusterListResult> {
    const where: Record<string, unknown> = { deletedAt: IsNull() };

    if (filter.organizationId) where.organizationId = filter.organizationId;
    if (filter.workspaceId) where.workspaceId = filter.workspaceId;
    if (filter.tenantId) where.tenantId = filter.tenantId;
    if (filter.provider) where.provider = filter.provider;
    if (filter.status) where.status = filter.status;
    if (filter.name) where.name = Like(`%${filter.name}%`);
    if (filter.region) where.region = filter.region;

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { createdAt: "DESC" },
    });

    return {
      clusters: entities.map((e) => ClusterMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(cluster: KubernetesCluster): Promise<void> {
    const entity = ClusterMapper.toEntity(cluster);
    await this.repository.save(entity);
  }

  async delete(id: ClusterId): Promise<void> {
    await this.repository.delete({ id: id.getValue() });
  }

  async softDelete(id: ClusterId): Promise<void> {
    await this.repository.softDelete({ id: id.getValue() });
  }
}
