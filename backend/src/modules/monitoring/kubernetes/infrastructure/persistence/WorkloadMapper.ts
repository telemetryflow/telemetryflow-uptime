import { KubernetesWorkload, WorkloadKind } from "../../domain/entities/KubernetesWorkload";
import { KubernetesWorkloadEntity } from "./entities";

export class WorkloadMapper {
  static toDomain(entity: KubernetesWorkloadEntity): KubernetesWorkload {
    return KubernetesWorkload.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId || undefined,
      organizationId: entity.organizationId || undefined,
      name: entity.name,
      kind: entity.kind as WorkloadKind,
      namespace: entity.namespace,
      desired: entity.desired,
      current: entity.current,
      ready: entity.ready,
      succeeded: entity.succeeded,
      failed: entity.failed,
      active: entity.active,
      labels: entity.labels || {},
      annotations: entity.annotations || {},
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesWorkload): KubernetesWorkloadEntity {
    const entity = new KubernetesWorkloadEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId() || null;
    entity.organizationId = domain.getOrganizationId() || null;
    entity.name = domain.getName();
    entity.kind = domain.getKind();
    entity.namespace = domain.getNamespace();
    entity.desired = domain.getDesired();
    entity.current = domain.getCurrent();
    entity.ready = domain.getReady();
    entity.succeeded = domain.getSucceeded();
    entity.failed = domain.getFailed();
    entity.active = domain.getActive();
    entity.labels = domain.getLabels();
    entity.annotations = domain.getAnnotations();
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
