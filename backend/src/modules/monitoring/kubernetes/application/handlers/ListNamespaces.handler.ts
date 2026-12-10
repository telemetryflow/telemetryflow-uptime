import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListNamespacesQuery } from "../queries";
import { NamespaceResponseDto } from "../dto";
import {
  INamespaceRepository,
  NAMESPACE_REPOSITORY,
} from "../../domain/repositories";

@QueryHandler(ListNamespacesQuery)
export class ListNamespacesHandler implements IQueryHandler<ListNamespacesQuery> {
  constructor(
    @Inject(NAMESPACE_REPOSITORY)
    private readonly namespaceRepository: INamespaceRepository,
  ) {}

  async execute(query: ListNamespacesQuery): Promise<NamespaceResponseDto[]> {
    const namespaces = await this.namespaceRepository.findAll({
      clusterId: query.clusterId,
      status: query.status,
      name: query.name,
    });

    return namespaces.map((ns) => ({
      id: ns.getId(),
      clusterId: ns.getClusterId(),
      name: ns.getName(),
      uid: ns.getUid(),
      status: ns.getStatus(),
      labels: ns.getLabels(),
      annotations: ns.getAnnotations(),
      createdAt: ns.getCreatedAt(),
      updatedAt: ns.getUpdatedAt(),
    }));
  }
}
