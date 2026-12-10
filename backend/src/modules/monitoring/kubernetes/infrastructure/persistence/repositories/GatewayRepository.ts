import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, FindOptionsWhere, Like } from "typeorm";
import { KubernetesGateway } from "../../../domain/entities/KubernetesGateway";
import {
  IKubernetesGatewayRepository,
  GatewayFilter,
  GatewayPagination,
  GatewayListResult,
} from "../../../domain/repositories/IGatewayRepository";
import { KubernetesGatewayEntity } from "../entities";
import { GatewayMapper } from "../GatewayMapper";

@Injectable()
export class KubernetesGatewayRepository implements IKubernetesGatewayRepository {
  constructor(
    @InjectRepository(KubernetesGatewayEntity)
    private readonly repository: Repository<KubernetesGatewayEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesGateway | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return GatewayMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesGateway[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { namespace: "ASC", name: "ASC" },
    });
    return entities.map((e) => GatewayMapper.toDomain(e));
  }

  async findAll(
    filter: GatewayFilter,
    pagination: GatewayPagination,
  ): Promise<GatewayListResult> {
    const where: FindOptionsWhere<KubernetesGatewayEntity> = {
      clusterId: filter.clusterId,
    };
    if (filter.organizationId) where.organizationId = filter.organizationId;
    if (filter.namespaceId) where.namespaceId = filter.namespaceId;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { namespace: "ASC", name: "ASC" },
    });

    return {
      gateways: entities.map((e) => GatewayMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(gateway: KubernetesGateway): Promise<void> {
    await this.repository.save(GatewayMapper.toEntity(gateway));
  }

  async saveMany(gateways: KubernetesGateway[]): Promise<void> {
    await this.repository.save(gateways.map((g) => GatewayMapper.toEntity(g)));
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
