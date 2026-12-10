import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between } from "typeorm";
import { NetworkTrafficEntity } from "./entities/NetworkTraffic.entity";

export const NETWORK_TRAFFIC_REPOSITORY = "NETWORK_TRAFFIC_REPOSITORY";

@Injectable()
export class NetworkTrafficRepository {
  constructor(
    @InjectRepository(NetworkTrafficEntity)
    private readonly repository: Repository<NetworkTrafficEntity>,
  ) {}

  async findByNodeId(
    nodeId: string,
    from: Date,
    to: Date,
  ): Promise<NetworkTrafficEntity[]> {
    return this.repository.find({
      where: {
        nodeId,
        timestamp: Between(from, to),
      },
      order: { timestamp: "DESC" },
    });
  }

  async create(
    traffic: Partial<NetworkTrafficEntity>,
  ): Promise<NetworkTrafficEntity> {
    const entity = this.repository.create(traffic);
    return this.repository.save(entity);
  }
}
