import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, FindOptionsWhere, Like } from "typeorm";
import { KubernetesHttpRoute } from "../../../domain/entities/KubernetesHttpRoute";
import {
  IKubernetesHttpRouteRepository,
  HttpRouteFilter,
  HttpRoutePagination,
  HttpRouteListResult,
} from "../../../domain/repositories/IHttpRouteRepository";
import { KubernetesHttpRouteEntity } from "../entities";
import { HttpRouteMapper } from "../HttpRouteMapper";

@Injectable()
export class KubernetesHttpRouteRepository implements IKubernetesHttpRouteRepository {
  constructor(
    @InjectRepository(KubernetesHttpRouteEntity)
    private readonly repository: Repository<KubernetesHttpRouteEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesHttpRoute | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return HttpRouteMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesHttpRoute[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { namespace: "ASC", name: "ASC" },
    });
    return entities.map((e) => HttpRouteMapper.toDomain(e));
  }

  async findAll(
    filter: HttpRouteFilter,
    pagination: HttpRoutePagination,
  ): Promise<HttpRouteListResult> {
    const where: FindOptionsWhere<KubernetesHttpRouteEntity> = {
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
      httpRoutes: entities.map((e) => HttpRouteMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(httpRoute: KubernetesHttpRoute): Promise<void> {
    await this.repository.save(HttpRouteMapper.toEntity(httpRoute));
  }

  async saveMany(httpRoutes: KubernetesHttpRoute[]): Promise<void> {
    await this.repository.save(httpRoutes.map((r) => HttpRouteMapper.toEntity(r)));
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
