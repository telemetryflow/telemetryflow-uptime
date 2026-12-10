import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AtlasConnectionEntity } from "../../../domain/entities/atlas-connection.entity";
import { IAtlasConnectionRepository } from "../../../domain/repositories/atlas-connection.repository.interface";

@Injectable()
export class TypeormAtlasConnectionRepository implements IAtlasConnectionRepository {
  private readonly logger = new Logger(TypeormAtlasConnectionRepository.name);

  constructor(
    @InjectRepository(AtlasConnectionEntity)
    private readonly repo: Repository<AtlasConnectionEntity>,
  ) {}

  async findByWorkspace(orgId: string, workspaceId: string): Promise<AtlasConnectionEntity[]> {
    return this.repo.find({
      where: { organizationId: orgId, workspaceId },
      order: { createdAt: "DESC" },
    });
  }

  async findById(id: string, orgId: string): Promise<AtlasConnectionEntity | null> {
    return this.repo.findOne({ where: { id, organizationId: orgId } });
  }

  async findActive(): Promise<AtlasConnectionEntity[]> {
    return this.repo.find({ where: { status: "active" } });
  }

  async findByOrgId(orgId: string): Promise<{ items: AtlasConnectionEntity[]; total: number }> {
    const [items, total] = await this.repo.findAndCount({
      where: { organizationId: orgId },
      order: { createdAt: "DESC" },
    });
    return { items, total };
  }

  async findPaginated(
    orgId: string,
    page = 1,
    limit = 20,
  ): Promise<{ items: AtlasConnectionEntity[]; total: number }> {
    const [items, total] = await this.repo.findAndCount({
      where: { organizationId: orgId },
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: "DESC" },
    });
    return { items, total };
  }

  async save(entity: AtlasConnectionEntity): Promise<AtlasConnectionEntity> {
    return this.repo.save(entity);
  }

  async update(
    id: string,
    orgId: string,
    data: Partial<AtlasConnectionEntity>,
  ): Promise<AtlasConnectionEntity> {
    await this.repo.update({ id, organizationId: orgId }, data);
    return this.findById(id, orgId) as Promise<AtlasConnectionEntity>;
  }

  async softDelete(id: string, orgId: string): Promise<void> {
    // Hard delete to free unique constraint for re-registration
    await this.repo.delete({ id, organizationId: orgId });
  }
}
