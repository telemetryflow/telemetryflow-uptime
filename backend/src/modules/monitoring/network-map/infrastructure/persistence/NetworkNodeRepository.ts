import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { NetworkNodeEntity } from "./entities/NetworkNode.entity";
import { INetworkNodeRepository } from "../../domain/repositories";

@Injectable()
export class NetworkNodeRepository implements INetworkNodeRepository {
  constructor(
    @InjectRepository(NetworkNodeEntity)
    private readonly repository: Repository<NetworkNodeEntity>,
  ) {}

  async findAll(organizationId: string): Promise<NetworkNodeEntity[]> {
    return this.repository.find({
      where: { organizationId, deletedAt: null },
    });
  }

  async findById(id: string): Promise<NetworkNodeEntity | null> {
    return this.repository.findOne({
      where: { id, deletedAt: null },
    });
  }

  async findByOrganizationId(
    organizationId: string,
  ): Promise<NetworkNodeEntity[]> {
    return this.repository.find({
      where: { organizationId, deletedAt: null },
    });
  }

  async findByName(
    organizationId: string,
    name: string,
  ): Promise<NetworkNodeEntity | null> {
    return this.repository.findOne({
      where: { organizationId, name, deletedAt: null },
    });
  }

  async findByIpAddress(
    organizationId: string,
    ipAddress: string,
  ): Promise<NetworkNodeEntity | null> {
    return this.repository.findOne({
      where: { organizationId, ipAddress, deletedAt: null },
    });
  }

  async create(node: Partial<NetworkNodeEntity>): Promise<NetworkNodeEntity> {
    const entity = this.repository.create(node);
    return this.repository.save(entity);
  }

  async update(
    id: string,
    node: Partial<NetworkNodeEntity>,
  ): Promise<NetworkNodeEntity> {
    await this.repository.update(id, node);
    return this.findById(id);
  }

  async delete(id: string): Promise<void> {
    await this.repository.update(id, { deletedAt: new Date() });
  }
}
