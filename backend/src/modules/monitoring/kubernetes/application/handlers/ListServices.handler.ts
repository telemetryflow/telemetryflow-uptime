import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListServicesQuery } from "../queries/ListServices.query";
import {
  IKubernetesServiceRepository,
  KUBERNETES_SERVICE_REPOSITORY,
} from "../../domain/repositories/IServiceRepository";

@QueryHandler(ListServicesQuery)
export class ListServicesHandler
  implements IQueryHandler<ListServicesQuery>
{
  constructor(
    @Inject(KUBERNETES_SERVICE_REPOSITORY)
    private readonly serviceRepository: IKubernetesServiceRepository,
  ) {}

  async execute(query: ListServicesQuery) {
    const result = await this.serviceRepository.findAll(
      {
        clusterId: query.clusterId,
        organizationId: query.organizationId,
        namespaceId: query.namespaceId,
        name: query.name,
        type: query.type,
      },
      {
        page: query.page,
        limit: query.limit,
      },
    );

    return {
      services: result.services.map((svc) => ({
        id: svc.getId(),
        clusterId: svc.getClusterId(),
        namespaceId: svc.getNamespaceId(),
        name: svc.getName(),
        namespace: svc.getNamespace(),
        type: svc.getType(),
        clusterIP: svc.getClusterIP() ?? "-",
        externalIP: svc.getFormattedExternalIP(),
        ports: svc.getFormattedPorts(),
        portList: svc.getPorts(),
        endpointCount: svc.getEndpointCount(),
        healthStatus: svc.getHealthStatus(),
        status: "Active",
        labels: svc.getLabels(),
        createdAt: svc.getCreatedAt(),
        updatedAt: svc.getUpdatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
