import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListNodesQuery } from "../queries";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
} from "../../domain/repositories";
import { NetworkNodeEntity } from "../../infrastructure/persistence/entities/NetworkNode.entity";

@QueryHandler(ListNodesQuery)
export class ListNodesHandler implements IQueryHandler<ListNodesQuery> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
  ) {}

  async execute(query: ListNodesQuery): Promise<NetworkNodeEntity[]> {
    const nodes = await this.nodeRepository.findByOrganizationId(
      query.organizationId,
    );

    // Apply optional filters
    let filtered = nodes;

    if (query.type) {
      filtered = filtered.filter((node) => node.type === query.type);
    }

    if (query.status) {
      filtered = filtered.filter((node) => node.status === query.status);
    }

    if (query.cluster) {
      filtered = filtered.filter((node) => node.cluster === query.cluster);
    }

    if (query.namespace) {
      filtered = filtered.filter((node) => node.namespace === query.namespace);
    }

    return filtered;
  }
}
