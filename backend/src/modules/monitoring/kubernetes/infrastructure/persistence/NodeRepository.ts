import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Like } from "typeorm";
import { KubernetesNode } from "../../domain/entities";
import { INodeRepository, NodeFilter } from "../../domain/repositories";
import { KubernetesNodeEntity } from "./entities";
import { NodeMapper } from "./NodeMapper";

@Injectable()
export class NodeRepository implements INodeRepository {
  constructor(
    @InjectRepository(KubernetesNodeEntity)
    private readonly repository: Repository<KubernetesNodeEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesNode | null> {
    const entity = await this.repository.findOne({
      where: { id },
    });

    if (!entity) return null;
    return NodeMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesNode[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { name: "ASC" },
    });

    return entities.map((e) => NodeMapper.toDomain(e));
  }

  async findAll(filter: NodeFilter): Promise<KubernetesNode[]> {
    const where: Record<string, unknown> = { clusterId: filter.clusterId };

    if (filter.status) where.status = filter.status;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const entities = await this.repository.find({
      where,
      order: { name: "ASC" },
    });

    return entities.map((e) => NodeMapper.toDomain(e));
  }

  async save(node: KubernetesNode): Promise<void> {
    const entity = NodeMapper.toEntity(node);
    await this.repository.save(entity);
  }

  async saveMany(nodes: KubernetesNode[]): Promise<void> {
    const entities = nodes.map((n) => NodeMapper.toEntity(n));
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
