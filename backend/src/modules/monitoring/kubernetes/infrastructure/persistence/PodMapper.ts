import { KubernetesPod, ContainerInfo } from "../../domain/entities";
import { KubernetesPodEntity } from "./entities";

export class PodMapper {
  static toDomain(entity: KubernetesPodEntity): KubernetesPod {
    return KubernetesPod.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId,
      nodeId: entity.nodeId,
      name: entity.name,
      uid: entity.uid,
      phase: entity.phase,
      ip: entity.ip,
      qosClass: entity.qosClass,
      restartCount: entity.restartCount,
      startTime: entity.startTime,
      containers: (entity.containers || []) as unknown as ContainerInfo[],
      labels: entity.labels || {},
      annotations: entity.annotations || {},
      conditions: entity.conditions || [],
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(pod: KubernetesPod): Partial<KubernetesPodEntity> {
    return {
      id: pod.getId(),
      clusterId: pod.getClusterId(),
      namespaceId: pod.getNamespaceId(),
      nodeId: pod.getNodeId(),
      name: pod.getName(),
      uid: pod.getUid(),
      phase: pod.getPhase(),
      ip: pod.getIp(),
      qosClass: pod.getQosClass(),
      restartCount: pod.getRestartCount(),
      startTime: pod.getStartTime(),
      containers: pod.getContainers() as unknown as Record<string, unknown>[],
      labels: pod.getLabels(),
      annotations: pod.getAnnotations(),
      conditions: pod.getConditions(),
      createdAt: pod.getCreatedAt(),
      updatedAt: pod.getUpdatedAt(),
    };
  }
}
