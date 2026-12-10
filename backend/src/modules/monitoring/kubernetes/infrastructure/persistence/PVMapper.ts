import {
  KubernetesPersistentVolume,
  PVAccessMode,
  PVReclaimPolicy,
  PVPhase,
  PVCapacity,
  PVClaimRef,
} from "../../domain/entities/KubernetesPersistentVolume";
import { KubernetesPVEntity } from "./entities";

export class PVMapper {
  static toDomain(entity: KubernetesPVEntity): KubernetesPersistentVolume {
    return KubernetesPersistentVolume.reconstitute({
      id: entity.id,
      clusterId: entity.clusterId,
      organizationId: entity.organizationId,
      name: entity.name,
      uid: entity.uid || undefined,
      capacity: entity.capacity as unknown as PVCapacity,
      accessModes: entity.accessModes as PVAccessMode[],
      reclaimPolicy: entity.reclaimPolicy as PVReclaimPolicy,
      storageClassName: entity.storageClassName,
      volumeMode: entity.volumeMode as "Filesystem" | "Block",
      phase: entity.phase as PVPhase,
      claimRef: entity.claimRef as unknown as PVClaimRef | undefined,
      labels: entity.labels,
      annotations: entity.annotations,
      persistentVolumeSource: entity.persistentVolumeSource,
      mountOptions: entity.mountOptions || undefined,
      nodeAffinity: entity.nodeAffinity || undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(domain: KubernetesPersistentVolume): KubernetesPVEntity {
    const entity = new KubernetesPVEntity();
    entity.id = domain.getId();
    entity.clusterId = domain.getClusterId();
    entity.organizationId = domain.getOrganizationId();
    entity.name = domain.getName();
    entity.uid = domain.getUid() || null;
    entity.capacity = domain.getCapacity() as unknown as Record<string, string>;
    entity.accessModes = domain.getAccessModes();
    entity.reclaimPolicy = domain.getReclaimPolicy();
    entity.storageClassName = domain.getStorageClassName();
    entity.volumeMode = domain.getVolumeMode();
    entity.phase = domain.getPhase();
    entity.claimRef = (domain.getClaimRef() as unknown as Record<string, unknown>) || null;
    entity.labels = domain.getLabels();
    entity.annotations = domain.getAnnotations();
    entity.persistentVolumeSource = domain.getPersistentVolumeSource();
    entity.mountOptions = domain.getMountOptions() || null;
    entity.nodeAffinity = domain.getNodeAffinity() || null;
    entity.createdAt = domain.getCreatedAt();
    entity.updatedAt = domain.getUpdatedAt();
    return entity;
  }
}
