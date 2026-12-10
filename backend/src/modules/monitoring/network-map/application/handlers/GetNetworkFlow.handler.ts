import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetNetworkFlowQuery } from "../queries";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
  NETWORK_CONNECTION_REPOSITORY,
  INetworkConnectionRepository,
} from "../../domain/repositories";
import { NetworkNodeEntity } from "../../infrastructure/persistence/entities/NetworkNode.entity";
import { NetworkConnectionEntity } from "../../infrastructure/persistence/entities/NetworkConnection.entity";

export interface NetworkFlowResponse {
  nodes: NetworkNodeEntity[];
  connections: NetworkConnectionEntity[];
  timeRange: {
    from: Date;
    to: Date;
  };
}

@QueryHandler(GetNetworkFlowQuery)
export class GetNetworkFlowHandler implements IQueryHandler<GetNetworkFlowQuery> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
    @Inject(NETWORK_CONNECTION_REPOSITORY)
    private readonly connectionRepository: INetworkConnectionRepository,
  ) {}

  async execute(query: GetNetworkFlowQuery): Promise<NetworkFlowResponse> {
    const now = new Date();
    const from = query.from ?? new Date(now.getTime() - 24 * 60 * 60 * 1000); // Default 24h ago
    const to = query.to ?? now;

    const nodes = await this.nodeRepository.findByOrganizationId(
      query.organizationId,
    );

    const connections = await this.connectionRepository.findByOrganizationId(
      query.organizationId,
    );

    return {
      nodes,
      connections,
      timeRange: {
        from,
        to,
      },
    };
  }
}
