import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetNodeQuery } from "../queries";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
} from "../../domain/repositories";
import { NetworkNodeEntity } from "../../infrastructure/persistence/entities/NetworkNode.entity";

@QueryHandler(GetNodeQuery)
export class GetNodeHandler implements IQueryHandler<GetNodeQuery> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
  ) {}

  async execute(query: GetNodeQuery): Promise<NetworkNodeEntity> {
    const node = await this.nodeRepository.findById(query.id);

    if (!node) {
      throw new NotFoundException("Network node not found");
    }

    if (node.organizationId !== query.organizationId) {
      throw new NotFoundException("Network node not found");
    }

    return node;
  }
}
