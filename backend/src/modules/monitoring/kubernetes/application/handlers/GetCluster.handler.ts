import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetClusterQuery } from "../queries";
import { ClusterResponseDto } from "../dto";
import { ClusterId } from "../../domain/value-objects";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

@QueryHandler(GetClusterQuery)
export class GetClusterHandler implements IQueryHandler<GetClusterQuery> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
  ) {}

  async execute(query: GetClusterQuery): Promise<ClusterResponseDto> {
    const clusterId = ClusterId.fromString(query.id);
    const cluster = await this.clusterRepository.findById(clusterId);

    if (!cluster) {
      throw new NotFoundException(`Cluster with ID '${query.id}' not found`);
    }

    // Verify organization ownership
    if (cluster.getOrganizationId() !== query.organizationId) {
      throw new NotFoundException(`Cluster with ID '${query.id}' not found`);
    }

    return {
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
      createdAt: cluster.getCreatedAt(),
      updatedAt: cluster.getUpdatedAt(),
    };
  }
}
