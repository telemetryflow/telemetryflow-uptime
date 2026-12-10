import {
  KubernetesGateway,
  GatewayListenerProps,
  GatewayAddressProps,
} from "../../domain/entities/KubernetesGateway";
import { KubernetesGatewayEntity } from "./entities";

export class GatewayMapper {
  static toDomain(entity: KubernetesGatewayEntity): KubernetesGateway {
    return KubernetesGateway.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId || undefined,
      organizationId: entity.organizationId || undefined,
      name: entity.name,
      namespace: entity.namespace,
      gatewayClassName: entity.gatewayClassName || "",
      listeners: (entity.listeners || []) as unknown as GatewayListenerProps[],
      addresses: (entity.addresses || []) as unknown as GatewayAddressProps[],
      attachedRoutes: entity.attachedRoutes || 0,
      status: entity.status || "",
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesGateway): KubernetesGatewayEntity {
    const entity = new KubernetesGatewayEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId() || null;
    entity.organizationId = domain.getOrganizationId() || null;
    entity.name = domain.getName();
    entity.namespace = domain.getNamespace();
    entity.gatewayClassName = domain.getGatewayClassName();
    entity.listeners = domain.getListeners() as unknown as Record<string, unknown>[];
    entity.addresses = domain.getAddresses() as unknown as Record<string, unknown>[];
    entity.attachedRoutes = domain.getAttachedRoutes();
    entity.status = domain.getStatus();
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
