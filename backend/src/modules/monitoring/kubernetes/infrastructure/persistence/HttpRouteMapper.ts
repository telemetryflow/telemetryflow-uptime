import {
  KubernetesHttpRoute,
  HttpRouteParentRefProps,
  HttpRouteRuleProps,
} from "../../domain/entities/KubernetesHttpRoute";
import { KubernetesHttpRouteEntity } from "./entities";

export class HttpRouteMapper {
  static toDomain(entity: KubernetesHttpRouteEntity): KubernetesHttpRoute {
    return KubernetesHttpRoute.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId || undefined,
      organizationId: entity.organizationId || undefined,
      name: entity.name,
      namespace: entity.namespace,
      parentRefs: (entity.parentRefs || []) as unknown as HttpRouteParentRefProps[],
      hostnames: entity.hostnames || [],
      rules: (entity.rules || []) as unknown as HttpRouteRuleProps[],
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesHttpRoute): KubernetesHttpRouteEntity {
    const entity = new KubernetesHttpRouteEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId() || null;
    entity.organizationId = domain.getOrganizationId() || null;
    entity.name = domain.getName();
    entity.namespace = domain.getNamespace();
    entity.parentRefs = domain.getParentRefs() as unknown as Record<string, unknown>[];
    entity.hostnames = domain.getHostnames();
    entity.rules = domain.getRules() as unknown as Record<string, unknown>[];
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
