import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AtlasClusterEntity } from "../../../domain/entities/atlas-cluster.entity";
import { IAtlasClusterRepository } from "../../../domain/repositories/atlas-cluster.repository.interface";

@Injectable()
export class TypeormAtlasClusterRepository implements IAtlasClusterRepository {
  private readonly logger = new Logger(TypeormAtlasClusterRepository.name);

  constructor(
    @InjectRepository(AtlasClusterEntity)
    private readonly repo: Repository<AtlasClusterEntity>,
  ) {}

  async findByConnection(connectionId: string, orgId: string): Promise<AtlasClusterEntity[]> {
    return this.repo.find({
      where: { connectionId, organizationId: orgId },
      order: { clusterName: "ASC" },
    });
  }

  async findById(id: string, orgId: string): Promise<AtlasClusterEntity | null> {
    return this.repo.findOne({ where: { id, organizationId: orgId } });
  }

  async findByName(
    connectionId: string,
    clusterName: string,
  ): Promise<AtlasClusterEntity | null> {
    return this.repo.findOne({ where: { connectionId, clusterName } });
  }

  async save(entity: AtlasClusterEntity): Promise<AtlasClusterEntity> {
    return this.repo.save(entity);
  }

  async saveBatch(entities: AtlasClusterEntity[]): Promise<void> {
    if (entities.length === 0) return;
    await this.repo.save(entities);
  }

  async update(
    id: string,
    orgId: string,
    data: Partial<AtlasClusterEntity>,
  ): Promise<AtlasClusterEntity> {
    await this.repo.update({ id, organizationId: orgId }, data);
    return this.findById(id, orgId) as Promise<AtlasClusterEntity>;
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async softDeleteByConnection(connectionId: string, orgId: string): Promise<void> {
    await this.repo.delete({ connectionId, organizationId: orgId });
  }
}
