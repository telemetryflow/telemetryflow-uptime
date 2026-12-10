import { KubernetesService, ServicePortProps } from "../../domain/entities/KubernetesService";
import { KubernetesServiceEntity } from "./entities";

export class ServiceMapper {
  static toDomain(entity: KubernetesServiceEntity): KubernetesService {
    return KubernetesService.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId || undefined,
      organizationId: entity.organizationId || undefined,
      name: entity.name,
      namespace: entity.namespace,
      type: entity.type,
      clusterIP: entity.clusterIP || undefined,
      externalIPs: entity.externalIPs || [],
      ports: (entity.ports || []) as unknown as ServicePortProps[],
      selector: entity.selector || {},
      endpointCount: entity.endpointCount,
      labels: entity.labels || {},
      annotations: entity.annotations || {},
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesService): KubernetesServiceEntity {
    const entity = new KubernetesServiceEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId() || null;
    entity.organizationId = domain.getOrganizationId() || null;
    entity.name = domain.getName();
    entity.namespace = domain.getNamespace();
    entity.type = domain.getType();
    entity.clusterIP = domain.getClusterIP() || null;
    entity.externalIPs = domain.getExternalIPs();
    entity.ports = domain.getPorts() as unknown as Record<string, unknown>[];
    entity.selector = domain.getSelector();
    entity.endpointCount = domain.getEndpointCount();
    entity.labels = domain.getLabels();
    entity.annotations = domain.getAnnotations();
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
