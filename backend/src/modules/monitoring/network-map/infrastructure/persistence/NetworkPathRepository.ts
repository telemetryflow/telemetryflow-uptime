import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { NetworkPathEntity } from "./entities/NetworkPath.entity";

export const NETWORK_PATH_REPOSITORY = "NETWORK_PATH_REPOSITORY";

@Injectable()
export class NetworkPathRepository {
  constructor(
    @InjectRepository(NetworkPathEntity)
    private readonly repository: Repository<NetworkPathEntity>,
  ) {}

  async findByOrganizationId(
    organizationId: string,
  ): Promise<NetworkPathEntity[]> {
    return this.repository.find({
      where: { organizationId, isActive: true },
      order: { lastCheckedAt: "DESC" },
    });
  }

  async findById(id: string): Promise<NetworkPathEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async upsertPath(
    path: Partial<NetworkPathEntity>,
  ): Promise<NetworkPathEntity> {
    if (path.sourceIp && path.destinationIp && path.organizationId) {
      const existing = await this.repository.findOne({
        where: {
          sourceIp: path.sourceIp,
          destinationIp: path.destinationIp,
          organizationId: path.organizationId,
        },
      });
      if (existing) {
        await this.repository.update(existing.id, {
          ...path,
          lastCheckedAt: new Date(),
        });
        return this.findById(existing.id);
      }
    }
    const entity = this.repository.create({
      ...path,
      lastCheckedAt: new Date(),
    });
    return this.repository.save(entity);
  }

  async saveBulk(
    paths: Partial<NetworkPathEntity>[],
  ): Promise<NetworkPathEntity[]> {
    const entities = paths.map((p) =>
      this.repository.create({ ...p, lastCheckedAt: new Date() }),
    );
    return this.repository.save(entities);
  }
}
