import {
  KubernetesDeployment,
  DeploymentStrategy,
  DeploymentContainerSpec,
  DeploymentCondition,
} from "../../domain/entities/KubernetesDeployment";
import { KubernetesDeploymentEntity } from "./entities";

export class DeploymentMapper {
  static toDomain(entity: KubernetesDeploymentEntity): KubernetesDeployment {
    return KubernetesDeployment.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId,
      organizationId: entity.organizationId,
      name: entity.name,
      uid: entity.uid || undefined,
      replicas: entity.replicas,
      readyReplicas: entity.readyReplicas,
      availableReplicas: entity.availableReplicas,
      unavailableReplicas: entity.unavailableReplicas,
      updatedReplicas: entity.updatedReplicas,
      strategy: entity.strategy as unknown as DeploymentStrategy,
      containers: entity.containers as unknown as DeploymentContainerSpec[],
      labels: entity.labels,
      annotations: entity.annotations,
      selector: entity.selector,
      conditions: entity.conditions as unknown as DeploymentCondition[],
      generation: entity.generation,
      observedGeneration: entity.observedGeneration || undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesDeployment): KubernetesDeploymentEntity {
    const entity = new KubernetesDeploymentEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId();
    entity.organizationId = domain.getOrganizationId();
    entity.name = domain.getName();
    entity.uid = domain.getUid() || null;
    entity.replicas = domain.getReplicas();
    entity.readyReplicas = domain.getReadyReplicas();
    entity.availableReplicas = domain.getAvailableReplicas();
    entity.unavailableReplicas = domain.getUnavailableReplicas();
    entity.updatedReplicas = domain.getUpdatedReplicas();
    entity.strategy = domain.getStrategy() as unknown as Record<string, unknown>;
    entity.containers = domain.getContainers() as unknown as Record<string, unknown>[];
    entity.labels = domain.getLabels();
    entity.annotations = domain.getAnnotations();
    entity.selector = domain.getSelector();
    entity.conditions = domain.getConditions() as unknown as Record<string, unknown>[];
    entity.generation = domain.getGeneration();
    entity.observedGeneration = domain.getObservedGeneration() || null;
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
