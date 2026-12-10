import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { AuroraInstanceStatusEntity } from "../entities/AuroraInstanceStatus.entity";

@Injectable()
export class TypeormAuroraInstanceRepository {
  constructor(
    @InjectRepository(AuroraInstanceStatusEntity)
    private readonly repo: Repository<AuroraInstanceStatusEntity>,
  ) {}

  async findById(id: string): Promise<AuroraInstanceStatusEntity | null> {
    return this.repo.findOne({ where: { id, deletedAt: IsNull() } });
  }

  async findByClusterTopologyId(clusterTopologyId: string): Promise<AuroraInstanceStatusEntity[]> {
    return this.repo.find({
      where: { clusterTopologyId, deletedAt: IsNull() },
      order: { role: "ASC", createdAt: "ASC" },
    });
  }

  async findByOrgAndIdentifier(
    organizationId: string,
    instanceIdentifier: string,
  ): Promise<AuroraInstanceStatusEntity | null> {
    return this.repo.findOne({
      where: { organizationId, instanceIdentifier, deletedAt: IsNull() },
    });
  }

  async findByOrganization(organizationId: string): Promise<AuroraInstanceStatusEntity[]> {
    return this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: "DESC" },
    });
  }

  async findWritersByOrganization(organizationId: string): Promise<AuroraInstanceStatusEntity[]> {
    return this.repo.find({
      where: { organizationId, role: "writer", deletedAt: IsNull() },
    });
  }

  async findReadersByCluster(clusterTopologyId: string): Promise<AuroraInstanceStatusEntity[]> {
    return this.repo.find({
      where: { clusterTopologyId, role: "reader", deletedAt: IsNull() },
    });
  }

  async save(entity: Partial<AuroraInstanceStatusEntity>): Promise<AuroraInstanceStatusEntity> {
    return this.repo.save(entity);
  }

  async saveMany(entities: Partial<AuroraInstanceStatusEntity>[]): Promise<AuroraInstanceStatusEntity[]> {
    return this.repo.save(entities);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async deleteByCluster(clusterTopologyId: string): Promise<void> {
    await this.repo.delete({ clusterTopologyId });
  }

  async countByCluster(clusterTopologyId: string): Promise<number> {
    return this.repo.count({ where: { clusterTopologyId, deletedAt: IsNull() } });
  }
}
