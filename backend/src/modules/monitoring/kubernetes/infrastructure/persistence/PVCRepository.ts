import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Like, FindOptionsWhere } from "typeorm";
import {
  KubernetesPersistentVolumeClaim,
  PVCPhase,
} from "../../domain/entities/KubernetesPersistentVolumeClaim";
import {
  IPersistentVolumeClaimRepository,
  PVCFilter,
  PVCPagination,
  PVCListResult,
} from "../../domain/repositories/IPersistentVolumeClaimRepository";
import { KubernetesPVCEntity } from "./entities";
import { PVCMapper } from "./PVCMapper";

@Injectable()
export class PVCRepository implements IPersistentVolumeClaimRepository {
  constructor(
    @InjectRepository(KubernetesPVCEntity)
    private readonly repository: Repository<KubernetesPVCEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesPersistentVolumeClaim | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return PVCMapper.toDomain(entity);
  }

  async findByClusterId(
    clusterId: string,
    pagination: PVCPagination,
  ): Promise<PVCListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { clusterId },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pvcs: entities.map((e) => PVCMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findByNamespaceId(
    namespaceId: string,
    organizationId: string,
    pagination: PVCPagination,
  ): Promise<PVCListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { namespaceId, organizationId },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pvcs: entities.map((e) => PVCMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findAll(
    filter: PVCFilter,
    pagination: PVCPagination,
  ): Promise<PVCListResult> {
    const where: FindOptionsWhere<KubernetesPVCEntity> = {
      clusterId: filter.clusterId,
      organizationId: filter.organizationId,
    };

    if (filter.namespaceId) where.namespaceId = filter.namespaceId;
    if (filter.storageClassName)
      where.storageClassName = filter.storageClassName;
    if (filter.phase) where.phase = filter.phase;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pvcs: entities.map((e) => PVCMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findByName(
    clusterId: string,
    namespaceId: string,
    name: string,
  ): Promise<KubernetesPersistentVolumeClaim | null> {
    const entity = await this.repository.findOne({
      where: { clusterId, namespaceId, name },
    });
    if (!entity) return null;
    return PVCMapper.toDomain(entity);
  }

  async findByVolumeName(
    clusterId: string,
    volumeName: string,
  ): Promise<KubernetesPersistentVolumeClaim | null> {
    const entity = await this.repository.findOne({
      where: { clusterId, volumeName },
    });
    if (!entity) return null;
    return PVCMapper.toDomain(entity);
  }

  async save(pvc: KubernetesPersistentVolumeClaim): Promise<void> {
    const entity = PVCMapper.toEntity(pvc);
    await this.repository.save(entity);
  }

  async saveMany(pvcs: KubernetesPersistentVolumeClaim[]): Promise<void> {
    const entities = pvcs.map((p) => PVCMapper.toEntity(p));
    await this.repository.save(entities);
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }

  async deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.repository.delete(ids);
  }

  async deleteByClusterId(clusterId: string): Promise<void> {
    await this.repository.delete({ clusterId });
  }

  async deleteByNamespaceId(namespaceId: string): Promise<void> {
    await this.repository.delete({ namespaceId });
  }

  async countByClusterId(clusterId: string): Promise<number> {
    return this.repository.count({ where: { clusterId } });
  }

  async countByNamespaceId(namespaceId: string): Promise<number> {
    return this.repository.count({ where: { namespaceId } });
  }

  async countByPhase(clusterId: string, phase: PVCPhase): Promise<number> {
    return this.repository.count({ where: { clusterId, phase } });
  }

  async getTotalRequestedStorageBytes(clusterId: string): Promise<number> {
    const entities = await this.repository.find({ where: { clusterId } });
    return entities.reduce((total, entity) => {
      const pvc = PVCMapper.toDomain(entity);
      return total + pvc.getRequestedStorageBytes();
    }, 0);
  }
}
