import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetNodeConnectionsQuery } from "../queries";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
  NETWORK_CONNECTION_REPOSITORY,
  INetworkConnectionRepository,
} from "../../domain/repositories";
import { NetworkConnectionEntity } from "../../infrastructure/persistence/entities/NetworkConnection.entity";

@QueryHandler(GetNodeConnectionsQuery)
export class GetNodeConnectionsHandler implements IQueryHandler<GetNodeConnectionsQuery> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
    @Inject(NETWORK_CONNECTION_REPOSITORY)
    private readonly connectionRepository: INetworkConnectionRepository,
  ) {}

  async execute(
    query: GetNodeConnectionsQuery,
  ): Promise<NetworkConnectionEntity[]> {
    // Verify node exists and belongs to organization
    const node = await this.nodeRepository.findById(query.nodeId);

    if (!node) {
      throw new NotFoundException("Network node not found");
    }

    if (node.organizationId !== query.organizationId) {
      throw new NotFoundException("Network node not found");
    }

    return this.connectionRepository.findByNodeId(query.nodeId);
  }
}
