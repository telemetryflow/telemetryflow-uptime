import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListHttpRoutesQuery } from "../queries/ListHttpRoutes.query";
import {
  IKubernetesHttpRouteRepository,
  KUBERNETES_HTTP_ROUTE_REPOSITORY,
} from "../../domain/repositories/IHttpRouteRepository";

@QueryHandler(ListHttpRoutesQuery)
export class ListHttpRoutesHandler
  implements IQueryHandler<ListHttpRoutesQuery>
{
  constructor(
    @Inject(KUBERNETES_HTTP_ROUTE_REPOSITORY)
    private readonly httpRouteRepository: IKubernetesHttpRouteRepository,
  ) {}

  async execute(query: ListHttpRoutesQuery) {
    const result = await this.httpRouteRepository.findAll(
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
      httpRoutes: result.httpRoutes.map((rt) => ({
        id: rt.getId(),
        clusterId: rt.getClusterId(),
        namespaceId: rt.getNamespaceId(),
        name: rt.getName(),
        namespace: rt.getNamespace(),
        parentRefs: rt.getParentRefs(),
        hostnames: rt.getHostnames(),
        rules: rt.getRules(),
        ruleCount: rt.getRuleCount(),
        age: rt.getCreatedAt(),
        createdAt: rt.getCreatedAt(),
        updatedAt: rt.getUpdatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
