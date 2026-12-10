import {
  KubernetesEvent,
  K8sEventType,
} from "../../domain/entities/KubernetesEvent";
import { KubernetesEventEntity } from "./entities";

export class EventMapper {
  static toDomain(entity: KubernetesEventEntity): KubernetesEvent {
    return KubernetesEvent.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId || undefined,
      organizationId: entity.organizationId || undefined,
      type: entity.type as K8sEventType,
      reason: entity.reason,
      message: entity.message,
      source: entity.source,
      involvedKind: entity.involvedKind,
      involvedName: entity.involvedName,
      namespace: entity.namespace || undefined,
      count: entity.count,
      firstTimestamp: entity.firstTimestamp,
      lastTimestamp: entity.lastTimestamp,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesEvent): KubernetesEventEntity {
    const entity = new KubernetesEventEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId() || null;
    entity.organizationId = domain.getOrganizationId() || null;
    entity.type = domain.getType();
    entity.reason = domain.getReason();
    entity.message = domain.getMessage();
    entity.source = domain.getSource();
    entity.involvedKind = domain.getInvolvedKind();
    entity.involvedName = domain.getInvolvedName();
    entity.namespace = domain.getNamespace() || null;
    entity.count = domain.getCount();
    entity.firstTimestamp = domain.getFirstTimestamp();
    entity.lastTimestamp = domain.getLastTimestamp();
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
