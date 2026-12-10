import { KubernetesNamespace } from "../../domain/entities";
import { KubernetesNamespaceEntity } from "./entities";

export class NamespaceMapper {
  static toDomain(entity: KubernetesNamespaceEntity): KubernetesNamespace {
    return KubernetesNamespace.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      name: entity.name,
      uid: entity.uid,
      status: entity.status,
      labels: entity.labels || {},
      annotations: entity.annotations || {},
      resourceQuota: entity.resourceQuota as any || undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(
    namespace: KubernetesNamespace,
  ): Partial<KubernetesNamespaceEntity> {
    return {
      id: namespace.getId(),
      clusterId: namespace.getClusterId(),
      name: namespace.getName(),
      uid: namespace.getUid(),
      status: namespace.getStatus(),
      labels: namespace.getLabels(),
      annotations: namespace.getAnnotations(),
      resourceQuota: namespace.getResourceQuota() as any || null,
      createdAt: namespace.getCreatedAt(),
      updatedAt: namespace.getUpdatedAt(),
    };
  }
}
