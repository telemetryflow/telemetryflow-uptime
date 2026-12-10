import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Like } from "typeorm";
import { KubernetesPod } from "../../domain/entities";
import {
  IPodRepository,
  PodFilter,
  PodPagination,
  PodListResult,
} from "../../domain/repositories";
import { KubernetesPodEntity } from "./entities";
import { PodMapper } from "./PodMapper";

@Injectable()
export class PodRepository implements IPodRepository {
  constructor(
    @InjectRepository(KubernetesPodEntity)
    private readonly repository: Repository<KubernetesPodEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesPod | null> {
    const entity = await this.repository.findOne({
      where: { id },
    });

    if (!entity) return null;
    return PodMapper.toDomain(entity);
  }

  async findByClusterId(
    clusterId: string,
    pagination: PodPagination,
  ): Promise<PodListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { clusterId },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pods: entities.map((e) => PodMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findByNamespaceId(
    namespaceId: string,
    pagination: PodPagination,
  ): Promise<PodListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { namespaceId },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pods: entities.map((e) => PodMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findAll(
    filter: PodFilter,
    pagination: PodPagination,
  ): Promise<PodListResult> {
    const where: Record<string, unknown> = { clusterId: filter.clusterId };

    if (filter.namespaceId) where.namespaceId = filter.namespaceId;
    if (filter.nodeId) where.nodeId = filter.nodeId;
    if (filter.phase) where.phase = filter.phase;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pods: entities.map((e) => PodMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(pod: KubernetesPod): Promise<void> {
    const entity = PodMapper.toEntity(pod);
    await this.repository.save(entity);
  }

  async saveMany(pods: KubernetesPod[]): Promise<void> {
    const entities = pods.map((p) => PodMapper.toEntity(p));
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
}
