import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { CockroachDBInstance } from "../../../domain/entities/cockroachdb-instance.entity";
import { ICockroachdbInstanceRepository } from "../../../domain/repositories/ICockroachdbInstanceRepository";

@Injectable()
export class TypeormCockroachdbInstanceRepository
  implements ICockroachdbInstanceRepository
{
  constructor(
    @InjectRepository(CockroachDBInstance)
    private readonly repo: Repository<CockroachDBInstance>,
  ) {}

  async findByOrganization(
    organizationId: string,
    page = 1,
    limit = 20,
  ): Promise<[CockroachDBInstance[], number]> {
    const [instances, total] = await this.repo.findAndCount({
      where: { organizationId },
      order: { createdAt: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });
    return [instances, total];
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<CockroachDBInstance | null> {
    return this.repo.findOne({ where: { id, organizationId } });
  }

  async findByClusterId(
    clusterId: string,
    organizationId: string,
  ): Promise<CockroachDBInstance | null> {
    return this.repo.findOne({ where: { clusterId, organizationId } });
  }

  async save(instance: CockroachDBInstance): Promise<CockroachDBInstance> {
    return this.repo.save(instance);
  }

  async remove(id: string, organizationId: string): Promise<void> {
    // Hard delete to free unique constraint for re-registration
    await this.repo.delete({ id, organizationId } as any);
  }
}
