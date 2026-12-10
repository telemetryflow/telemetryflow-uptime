import { KubernetesNode } from "../../domain/entities";
import { KubernetesNodeEntity } from "./entities";

export class NodeMapper {
  static toDomain(entity: KubernetesNodeEntity): KubernetesNode {
    return KubernetesNode.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      name: entity.name,
      uid: entity.uid,
      status: entity.status,
      roles: entity.roles || [],
      kubernetesVersion: entity.kubernetesVersion,
      osImage: entity.osImage,
      containerRuntime: entity.containerRuntime,
      cpuCapacity: entity.cpuCapacity,
      memoryCapacity: entity.memoryCapacity,
      podCapacity: entity.podCapacity,
      internalIp: entity.internalIp,
      labels: entity.labels || {},
      annotations: entity.annotations || {},
      conditions: entity.conditions || [],
      // Describe-level fields
      taints: entity.taints || [],
      cpuAllocatable: entity.cpuAllocatable,
      memoryAllocatable: entity.memoryAllocatable,
      externalIp: entity.externalIp,
      architecture: entity.architecture,
      images: entity.images || [],
      addresses: entity.addresses || [],
      systemInfo: entity.systemInfo,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(node: KubernetesNode): Partial<KubernetesNodeEntity> {
    return {
      id: node.getId(),
      clusterId: node.getClusterId(),
      name: node.getName(),
      uid: node.getUid(),
      status: node.getStatus(),
      roles: node.getRoles(),
      kubernetesVersion: node.getKubernetesVersion(),
      osImage: node.getOsImage(),
      containerRuntime: node.getContainerRuntime(),
      cpuCapacity: node.getCpuCapacity(),
      memoryCapacity: node.getMemoryCapacity(),
      podCapacity: node.getPodCapacity(),
      internalIp: node.getInternalIp(),
      labels: node.getLabels(),
      annotations: node.getAnnotations(),
      conditions: node.getConditions(),
      // Describe-level fields
      taints: node.getTaints(),
      cpuAllocatable: node.getCpuAllocatable(),
      memoryAllocatable: node.getMemoryAllocatable(),
      externalIp: node.getExternalIp(),
      architecture: node.getArchitecture(),
      images: node.getImages(),
      addresses: node.getAddresses(),
      systemInfo: node.getSystemInfo(),
      createdAt: node.getCreatedAt(),
      updatedAt: node.getUpdatedAt(),
    };
  }
}
