import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, FindOptionsWhere, Like } from "typeorm";
import { KubernetesIngress } from "../../../domain/entities/KubernetesIngress";
import {
  IKubernetesIngressRepository,
  IngressFilter,
  IngressPagination,
  IngressListResult,
} from "../../../domain/repositories/IIngressRepository";
import { KubernetesIngressEntity } from "../entities";
import { IngressMapper } from "../IngressMapper";

@Injectable()
export class KubernetesIngressRepository implements IKubernetesIngressRepository {
  constructor(
    @InjectRepository(KubernetesIngressEntity)
    private readonly repository: Repository<KubernetesIngressEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesIngress | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return IngressMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesIngress[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { namespace: "ASC", name: "ASC" },
    });
    return entities.map((e) => IngressMapper.toDomain(e));
  }

  async findAll(
    filter: IngressFilter,
    pagination: IngressPagination,
  ): Promise<IngressListResult> {
    const where: FindOptionsWhere<KubernetesIngressEntity> = {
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
      ingresses: entities.map((e) => IngressMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(ingress: KubernetesIngress): Promise<void> {
    await this.repository.save(IngressMapper.toEntity(ingress));
  }

  async saveMany(ingresses: KubernetesIngress[]): Promise<void> {
    await this.repository.save(ingresses.map((i) => IngressMapper.toEntity(i)));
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
