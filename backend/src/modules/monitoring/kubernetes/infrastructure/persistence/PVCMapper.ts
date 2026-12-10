import {
  KubernetesPersistentVolumeClaim,
  PVCPhase,
  PVCResources,
  PVCCondition,
} from "../../domain/entities/KubernetesPersistentVolumeClaim";
import { PVAccessMode } from "../../domain/entities/KubernetesPersistentVolume";
import { KubernetesPVCEntity } from "./entities";

export class PVCMapper {
  static toDomain(
    entity: KubernetesPVCEntity,
  ): KubernetesPersistentVolumeClaim {
    return KubernetesPersistentVolumeClaim.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      namespaceId: entity.namespaceId,
      organizationId: entity.organizationId,
      name: entity.name,
      uid: entity.uid || undefined,
      accessModes: entity.accessModes as PVAccessMode[],
      storageClassName: entity.storageClassName,
      volumeName: entity.volumeName || undefined,
      volumeMode: entity.volumeMode as "Filesystem" | "Block",
      phase: entity.phase as PVCPhase,
      resources: entity.resources as unknown as PVCResources,
      labels: entity.labels,
      annotations: entity.annotations,
      selector: entity.selector || undefined,
      conditions: entity.conditions as unknown as PVCCondition[],
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(
    domain: KubernetesPersistentVolumeClaim,
  ): KubernetesPVCEntity {
    const entity = new KubernetesPVCEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.namespaceId = domain.getNamespaceId();
    entity.organizationId = domain.getOrganizationId();
    entity.name = domain.getName();
    entity.uid = domain.getUid() || null;
    entity.accessModes = domain.getAccessModes();
    entity.storageClassName = domain.getStorageClassName();
    entity.volumeName = domain.getVolumeName() || null;
    entity.volumeMode = domain.getVolumeMode();
    entity.phase = domain.getPhase();
    entity.resources = domain.getResources() as unknown as Record<string, unknown>;
    entity.labels = domain.getLabels();
    entity.annotations = domain.getAnnotations();
    entity.selector = domain.getSelector() || null;
    entity.conditions = domain.getConditions() as unknown as Record<string, unknown>[];
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
