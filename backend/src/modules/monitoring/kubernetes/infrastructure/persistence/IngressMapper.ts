import { KubernetesIngress, IngressRuleProps, IngressTLSProps } from "../../domain/entities/KubernetesIngress";
import { KubernetesIngressEntity } from "./entities";

export class IngressMapper {
  static toDomain(entity: KubernetesIngressEntity): KubernetesIngress {
    return KubernetesIngress.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId || undefined,
      organizationId: entity.organizationId || undefined,
      name: entity.name,
      namespace: entity.namespace,
      ingressClass: entity.ingressClass || "",
      rules: (entity.rules || []) as unknown as IngressRuleProps[],
      tls: (entity.tls || []) as unknown as IngressTLSProps[],
      loadBalancers: entity.loadBalancers || [],
      labels: entity.labels || {},
      annotations: entity.annotations || {},
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesIngress): KubernetesIngressEntity {
    const entity = new KubernetesIngressEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId() || null;
    entity.organizationId = domain.getOrganizationId() || null;
    entity.name = domain.getName();
    entity.namespace = domain.getNamespace();
    entity.ingressClass = domain.getIngressClass();
    entity.rules = domain.getRules() as unknown as Record<string, unknown>[];
    entity.tls = domain.getTLS() as unknown as Record<string, unknown>[];
    entity.loadBalancers = domain.getLoadBalancers();
    entity.labels = domain.getLabels();
    entity.annotations = domain.getAnnotations();
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
