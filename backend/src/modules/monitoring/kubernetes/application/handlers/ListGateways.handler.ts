import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListGatewaysQuery } from "../queries/ListGateways.query";
import {
  IKubernetesGatewayRepository,
  KUBERNETES_GATEWAY_REPOSITORY,
} from "../../domain/repositories/IGatewayRepository";

@QueryHandler(ListGatewaysQuery)
export class ListGatewaysHandler implements IQueryHandler<ListGatewaysQuery> {
  constructor(
    @Inject(KUBERNETES_GATEWAY_REPOSITORY)
    private readonly gatewayRepository: IKubernetesGatewayRepository,
  ) {}

  async execute(query: ListGatewaysQuery) {
    const result = await this.gatewayRepository.findAll(
      {
        clusterId: query.clusterId,
        organizationId: query.organizationId,
        namespaceId: query.namespaceId,
        name: query.name,
      },
      {
        page: query.page,
        limit: query.limit,
      },
    );

    return {
      gateways: result.gateways.map((gw) => ({
        id: gw.getId(),
        clusterId: gw.getClusterId(),
        namespaceId: gw.getNamespaceId(),
        name: gw.getName(),
        namespace: gw.getNamespace(),
        gatewayClassName: gw.getGatewayClassName(),
        listeners: gw.getListeners(),
        addresses: gw.getAddresses(),
        attachedRoutes: gw.getAttachedRoutes(),
        listenerCount: gw.getListenerCount(),
        status: gw.getStatus(),
        age: gw.getCreatedAt(),
        createdAt: gw.getCreatedAt(),
        updatedAt: gw.getUpdatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
