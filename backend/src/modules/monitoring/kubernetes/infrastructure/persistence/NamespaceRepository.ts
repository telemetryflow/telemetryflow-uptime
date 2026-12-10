import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Like } from "typeorm";
import { KubernetesNamespace } from "../../domain/entities";
import {
  INamespaceRepository,
  NamespaceFilter,
} from "../../domain/repositories";
import { KubernetesNamespaceEntity } from "./entities";
import { NamespaceMapper } from "./NamespaceMapper";

@Injectable()
export class NamespaceRepository implements INamespaceRepository {
  constructor(
    @InjectRepository(KubernetesNamespaceEntity)
    private readonly repository: Repository<KubernetesNamespaceEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesNamespace | null> {
    const entity = await this.repository.findOne({
      where: { id },
    });

    if (!entity) return null;
    return NamespaceMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesNamespace[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { name: "ASC" },
    });

    return entities.map((e) => NamespaceMapper.toDomain(e));
  }

  async findAll(filter: NamespaceFilter): Promise<KubernetesNamespace[]> {
    const where: Record<string, unknown> = { clusterId: filter.clusterId };

    if (filter.status) where.status = filter.status;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const entities = await this.repository.find({
      where,
      order: { name: "ASC" },
    });

    return entities.map((e) => NamespaceMapper.toDomain(e));
  }

  async save(namespace: KubernetesNamespace): Promise<void> {
    const entity = NamespaceMapper.toEntity(namespace);
    await this.repository.save(entity);
  }

  async saveMany(namespaces: KubernetesNamespace[]): Promise<void> {
    const entities = namespaces.map((n) => NamespaceMapper.toEntity(n));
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
