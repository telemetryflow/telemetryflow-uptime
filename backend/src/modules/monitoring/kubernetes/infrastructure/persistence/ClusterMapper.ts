import { KubernetesCluster } from "../../domain/aggregates";
import { KubernetesClusterEntity } from "./entities";

export class ClusterMapper {
  static toDomain(entity: KubernetesClusterEntity): KubernetesCluster {
    return KubernetesCluster.reconstitute({
      id: entity.id,
      name: entity.name,
      displayName: entity.displayName,
      apiServerUrl: entity.apiServerUrl,
      version: entity.version,
      provider: entity.provider,
      region: entity.region,
      status: entity.status,
      nodeCount: entity.nodeCount,
      podCount: entity.podCount,
      namespaceCount: entity.namespaceCount,
      labels: entity.labels || {},
      annotations: entity.annotations || {},
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      tenantId: entity.tenantId,
      apiKeyId: entity.apiKeyId ?? undefined,
      agentEndpoint: entity.agentEndpoint ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  static toEntity(
    cluster: KubernetesCluster,
  ): Partial<KubernetesClusterEntity> {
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
      apiKeyId: cluster.getApiKeyId() ?? null,
      agentEndpoint: cluster.getAgentEndpoint() ?? null,
      createdAt: cluster.getCreatedAt(),
      updatedAt: cluster.getUpdatedAt(),
      deletedAt: cluster.getDeletedAt(),
    };
  }
}
