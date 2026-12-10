import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { GlobalDatabaseStatusEntity } from "../entities/GlobalDatabaseStatus.entity";

@Injectable()
export class TypeormGlobalDatabaseRepository {
  constructor(
    @InjectRepository(GlobalDatabaseStatusEntity)
    private readonly repo: Repository<GlobalDatabaseStatusEntity>,
  ) {}

  async findById(id: string): Promise<GlobalDatabaseStatusEntity | null> {
    return this.repo.findOne({ where: { id, deletedAt: IsNull() } });
  }

  async findByOrgAndIdentifier(
    organizationId: string,
    globalClusterIdentifier: string,
  ): Promise<GlobalDatabaseStatusEntity | null> {
    return this.repo.findOne({
      where: { organizationId, globalClusterIdentifier, deletedAt: IsNull() },
    });
  }

  async findByOrganization(organizationId: string): Promise<GlobalDatabaseStatusEntity[]> {
    return this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: "DESC" },
    });
  }

  async findByPrimaryCluster(primaryClusterId: string): Promise<GlobalDatabaseStatusEntity | null> {
    return this.repo.findOne({
      where: { primaryClusterId, deletedAt: IsNull() },
    });
  }

  async save(entity: Partial<GlobalDatabaseStatusEntity>): Promise<GlobalDatabaseStatusEntity> {
    return this.repo.save(entity);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
