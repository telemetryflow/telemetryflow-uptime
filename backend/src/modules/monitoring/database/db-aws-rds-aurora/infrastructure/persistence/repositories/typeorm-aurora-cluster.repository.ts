import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { AuroraClusterTopologyEntity } from "../entities/AuroraClusterTopology.entity";

@Injectable()
export class TypeormAuroraClusterRepository {
  constructor(
    @InjectRepository(AuroraClusterTopologyEntity)
    private readonly repo: Repository<AuroraClusterTopologyEntity>,
  ) {}

  async findById(id: string): Promise<AuroraClusterTopologyEntity | null> {
    return this.repo.findOne({ where: { id, deletedAt: IsNull() } });
  }

  async findByOrgAndIdentifier(
    organizationId: string,
    clusterIdentifier: string,
  ): Promise<AuroraClusterTopologyEntity | null> {
    return this.repo.findOne({
      where: { organizationId, clusterIdentifier, deletedAt: IsNull() },
    });
  }

  async findByOrganization(organizationId: string): Promise<AuroraClusterTopologyEntity[]> {
    return this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: "DESC" },
    });
  }

  async save(entity: Partial<AuroraClusterTopologyEntity>): Promise<AuroraClusterTopologyEntity> {
    return this.repo.save(entity);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async countByOrganization(organizationId: string): Promise<number> {
    return this.repo.count({ where: { organizationId, deletedAt: IsNull() } });
  }

  async countByStatus(organizationId: string, status: string): Promise<number> {
    return this.repo.count({ where: { organizationId, clusterStatus: status, deletedAt: IsNull() } });
  }
}
