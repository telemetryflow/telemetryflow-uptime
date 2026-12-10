import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { RdsMysqlInstanceEntity } from "../entities/RdsMysqlInstance.entity";

@Injectable()
export class TypeormRdsMysqlInstanceRepository {
  private readonly logger = new Logger(TypeormRdsMysqlInstanceRepository.name);

  constructor(
    @InjectRepository(RdsMysqlInstanceEntity)
    private readonly repo: Repository<RdsMysqlInstanceEntity>,
  ) {}

  async findAll(orgId: string, filters?: { status?: string; engine?: string }, page = 1, limit = 20): Promise<{ items: RdsMysqlInstanceEntity[]; total: number }> {
    const qb = this.repo.createQueryBuilder("i")
      .where("i.organizationId = :orgId", { orgId })
      .andWhere("i.deletedAt IS NULL");

    if (filters?.status) qb.andWhere("i.dbStatus = :status", { status: filters.status });
    if (filters?.engine) qb.andWhere("i.engine = :engine", { engine: filters.engine });

    const [items, total] = await qb
      .orderBy("i.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { items, total };
  }

  async findById(id: string, orgId: string): Promise<RdsMysqlInstanceEntity | null> {
    return this.repo.findOne({ where: { id, organizationId: orgId } });
  }

  async findByOrgAndIdentifier(orgId: string, credentialId: string, identifier: string): Promise<RdsMysqlInstanceEntity | null> {
    return this.repo.findOne({
      where: { organizationId: orgId, credentialId, dbInstanceIdentifier: identifier },
    });
  }

  async findReplicas(primaryIdentifier: string, orgId: string): Promise<RdsMysqlInstanceEntity[]> {
    return this.repo.createQueryBuilder("i")
      .where("i.organizationId = :orgId", { orgId })
      .andWhere("i.sourceDbIdentifier = :source", { source: primaryIdentifier })
      .andWhere("i.deletedAt IS NULL")
      .getMany();
  }

  async save(data: Partial<RdsMysqlInstanceEntity>): Promise<RdsMysqlInstanceEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async update(id: string, orgId: string, data: Partial<RdsMysqlInstanceEntity>): Promise<RdsMysqlInstanceEntity> {
    await this.repo.update({ id, organizationId: orgId }, data);
    return this.findById(id, orgId) as Promise<RdsMysqlInstanceEntity>;
  }

  async softDelete(id: string, orgId: string): Promise<void> {
    // Hard delete to free unique constraint for re-registration
    await this.repo.delete({ id, organizationId: orgId });
  }

  async findAllEnabled(): Promise<RdsMysqlInstanceEntity[]> {
    // System cron path: poll every organization's enabled instances. Each
    // instance carries its own organizationId which is forwarded to the
    // ingest commands. Scoping to a "default org" silently skipped other
    // tenants and crashed with 22P02 when the default org resolved to an
    // empty string (invalid uuid parameter).
    return this.repo.find({
      where: { collectionEnabled: true },
    });
  }
}
