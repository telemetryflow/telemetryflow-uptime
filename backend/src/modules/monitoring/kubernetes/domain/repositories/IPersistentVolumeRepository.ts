import {
  KubernetesPersistentVolume,
  PVPhase,
} from "../entities/KubernetesPersistentVolume";

export interface PVFilter {
  clusterId: string;
  organizationId: string;
  storageClassName?: string;
  phase?: PVPhase;
  name?: string;
}

export interface PVPagination {
  page: number;
  limit: number;
}

export interface PVListResult {
  pvs: KubernetesPersistentVolume[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IPersistentVolumeRepository {
  findById(id: string): Promise<KubernetesPersistentVolume | null>;
  findByClusterId(
    clusterId: string,
    pagination: PVPagination,
  ): Promise<PVListResult>;
  findAll(filter: PVFilter, pagination: PVPagination): Promise<PVListResult>;
  findByName(
    clusterId: string,
    name: string,
  ): Promise<KubernetesPersistentVolume | null>;
  findAvailable(
    clusterId: string,
    storageClassName: string,
    pagination: PVPagination,
  ): Promise<PVListResult>;
  save(pv: KubernetesPersistentVolume): Promise<void>;
  saveMany(pvs: KubernetesPersistentVolume[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
  countByPhase(clusterId: string, phase: PVPhase): Promise<number>;
  getTotalCapacityBytes(clusterId: string): Promise<number>;
}

export const PV_REPOSITORY = "IPersistentVolumeRepository";
