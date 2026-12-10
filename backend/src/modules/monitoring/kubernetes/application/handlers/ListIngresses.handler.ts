import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListIngressesQuery } from "../queries/ListIngresses.query";
import {
  IKubernetesIngressRepository,
  KUBERNETES_INGRESS_REPOSITORY,
} from "../../domain/repositories/IIngressRepository";

@QueryHandler(ListIngressesQuery)
export class ListIngressesHandler
  implements IQueryHandler<ListIngressesQuery>
{
  constructor(
    @Inject(KUBERNETES_INGRESS_REPOSITORY)
    private readonly ingressRepository: IKubernetesIngressRepository,
  ) {}

  async execute(query: ListIngressesQuery) {
    const result = await this.ingressRepository.findAll(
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
      ingresses: result.ingresses.map((ing) => ({
        id: ing.getId(),
        clusterId: ing.getClusterId(),
        namespaceId: ing.getNamespaceId(),
        name: ing.getName(),
        namespace: ing.getNamespace(),
        ingressClass: ing.getIngressClass(),
        hosts: ing.getHosts(),
        rules: ing.getRules(),
        tls: ing.getTLS(),
        hasTLS: ing.hasTLS(),
        ruleCount: ing.getRuleCount(),
        loadBalancers: ing.getLoadBalancers(),
        labels: ing.getLabels(),
        createdAt: ing.getCreatedAt(),
        updatedAt: ing.getUpdatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
