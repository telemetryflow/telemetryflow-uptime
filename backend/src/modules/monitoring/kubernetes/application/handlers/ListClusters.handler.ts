import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListClustersQuery } from "../queries";
import { ClusterListResponseDto, ClusterResponseDto } from "../dto";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

@QueryHandler(ListClustersQuery)
export class ListClustersHandler implements IQueryHandler<ListClustersQuery> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
  ) {}

  async execute(query: ListClustersQuery): Promise<ClusterListResponseDto> {
    const result = await this.clusterRepository.findAll(
      {
        organizationId: query.organizationId,
        workspaceId: query.workspaceId,
        tenantId: query.tenantId,
        provider: query.provider,
        status: query.status,
        name: query.name,
        region: query.region,
      },
      {
        page: query.page,
        limit: query.limit,
      },
    );

    const clusters: ClusterResponseDto[] = result.clusters.map((cluster) => ({
      id: cluster.getId().getValue(),
      name: cluster.getName(),
      displayName: cluster.getDisplayName(),
      apiServerUrl: cluster.getApiServerUrl(),
      version: cluster.getVersion(),
      provider: cluster.getProvider().getValue(),
      region: cluster.getRegion(),
      status: cluster.getStatus().getValue(),
      nodeCount: cluster.getNodeCount(),
      podCount: cluster.getPodCount(),
      namespaceCount: cluster.getNamespaceCount(),
      labels: cluster.getLabels(),
      annotations: cluster.getAnnotations(),
      organizationId: cluster.getOrganizationId(),
      workspaceId: cluster.getWorkspaceId(),
      tenantId: cluster.getTenantId(),
      apiKeyId: cluster.getApiKeyId(),
      createdAt: cluster.getCreatedAt(),
      updatedAt: cluster.getUpdatedAt(),
    }));

    return {
      clusters,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
