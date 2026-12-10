import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { NetworkConnectionEntity } from "./entities/NetworkConnection.entity";
import { INetworkConnectionRepository } from "../../domain/repositories";

@Injectable()
export class NetworkConnectionRepository
  implements INetworkConnectionRepository
{
  constructor(
    @InjectRepository(NetworkConnectionEntity)
    private readonly repository: Repository<NetworkConnectionEntity>,
  ) {}

  async findById(id: string): Promise<NetworkConnectionEntity | null> {
    return this.repository.findOne({
      where: { id, deletedAt: null },
    });
  }

  async findAll(organizationId: string): Promise<NetworkConnectionEntity[]> {
    return this.repository.find({
      where: { organizationId, deletedAt: null },
    });
  }

  async findByNodeId(nodeId: string): Promise<NetworkConnectionEntity[]> {
    return this.repository.find({
      where: [
        { sourceNodeId: nodeId, deletedAt: null },
        { targetNodeId: nodeId, deletedAt: null },
      ],
    });
  }

  async findByOrganizationId(
    organizationId: string,
  ): Promise<NetworkConnectionEntity[]> {
    return this.repository.find({
      where: { organizationId, deletedAt: null },
    });
  }

  async create(
    connection: Partial<NetworkConnectionEntity>,
  ): Promise<NetworkConnectionEntity> {
    const entity = this.repository.create(connection);
    return this.repository.save(entity);
  }

  async delete(id: string): Promise<void> {
    await this.repository.update(id, { deletedAt: new Date() });
  }
}
