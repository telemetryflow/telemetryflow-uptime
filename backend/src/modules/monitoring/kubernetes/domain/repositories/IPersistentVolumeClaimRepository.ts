import {
  KubernetesPersistentVolumeClaim,
  PVCPhase,
} from "../entities/KubernetesPersistentVolumeClaim";

export interface PVCFilter {
  clusterId: string;
  organizationId: string;
  namespaceId?: string;
  storageClassName?: string;
  phase?: PVCPhase;
  name?: string;
}

export interface PVCPagination {
  page: number;
  limit: number;
}

export interface PVCListResult {
  pvcs: KubernetesPersistentVolumeClaim[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IPersistentVolumeClaimRepository {
  findById(id: string): Promise<KubernetesPersistentVolumeClaim | null>;
  findByClusterId(
    clusterId: string,
    pagination: PVCPagination,
  ): Promise<PVCListResult>;
  findByNamespaceId(
    namespaceId: string,
    organizationId: string,
    pagination: PVCPagination,
  ): Promise<PVCListResult>;
  findAll(filter: PVCFilter, pagination: PVCPagination): Promise<PVCListResult>;
  findByName(
    clusterId: string,
    namespaceId: string,
    name: string,
  ): Promise<KubernetesPersistentVolumeClaim | null>;
  findByVolumeName(
    clusterId: string,
    volumeName: string,
  ): Promise<KubernetesPersistentVolumeClaim | null>;
  save(pvc: KubernetesPersistentVolumeClaim): Promise<void>;
  saveMany(pvcs: KubernetesPersistentVolumeClaim[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  deleteByNamespaceId(namespaceId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
  countByNamespaceId(namespaceId: string): Promise<number>;
  countByPhase(clusterId: string, phase: PVCPhase): Promise<number>;
  getTotalRequestedStorageBytes(clusterId: string): Promise<number>;
}

export const PVC_REPOSITORY = "IPersistentVolumeClaimRepository";
