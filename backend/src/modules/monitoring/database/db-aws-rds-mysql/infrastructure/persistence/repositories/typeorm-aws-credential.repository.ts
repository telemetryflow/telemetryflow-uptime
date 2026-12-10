import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AwsCredentialEntity } from "../entities/AwsCredential.entity";

@Injectable()
export class TypeormAwsCredentialRepository {
  private readonly logger = new Logger(TypeormAwsCredentialRepository.name);

  constructor(
    @InjectRepository(AwsCredentialEntity)
    private readonly repo: Repository<AwsCredentialEntity>,
  ) {}

  async findAll(orgId: string, page = 1, limit = 20): Promise<{ items: AwsCredentialEntity[]; total: number }> {
    const [items, total] = await this.repo.findAndCount({
      where: { organizationId: orgId, deletedAt: null as any },
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: "DESC" },
    });
    return { items, total };
  }

  async findById(id: string, orgId: string): Promise<AwsCredentialEntity | null> {
    return this.repo.findOne({ where: { id, organizationId: orgId } });
  }

  async findByName(orgId: string, name: string): Promise<AwsCredentialEntity | null> {
    return this.repo.findOne({ where: { organizationId: orgId, name } });
  }

  async save(data: Partial<AwsCredentialEntity>): Promise<AwsCredentialEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async update(id: string, orgId: string, data: Partial<AwsCredentialEntity>): Promise<AwsCredentialEntity> {
    await this.repo.update({ id, organizationId: orgId }, data);
    return this.findById(id, orgId) as Promise<AwsCredentialEntity>;
  }

  async softDelete(id: string, orgId: string): Promise<void> {
    await this.repo.delete({ id, organizationId: orgId });
  }
}
