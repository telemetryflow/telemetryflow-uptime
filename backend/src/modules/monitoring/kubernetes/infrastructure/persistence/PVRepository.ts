import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Like, FindOptionsWhere } from "typeorm";
import {
  KubernetesPersistentVolume,
  PVPhase,
} from "../../domain/entities/KubernetesPersistentVolume";
import {
  IPersistentVolumeRepository,
  PVFilter,
  PVPagination,
  PVListResult,
} from "../../domain/repositories/IPersistentVolumeRepository";
import { KubernetesPVEntity } from "./entities";
import { PVMapper } from "./PVMapper";

@Injectable()
export class PVRepository implements IPersistentVolumeRepository {
  constructor(
    @InjectRepository(KubernetesPVEntity)
    private readonly repository: Repository<KubernetesPVEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesPersistentVolume | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return PVMapper.toDomain(entity);
  }

  async findByClusterId(
    clusterId: string,
    pagination: PVPagination,
  ): Promise<PVListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { clusterId },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pvs: entities.map((e) => PVMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findAll(
    filter: PVFilter,
    pagination: PVPagination,
  ): Promise<PVListResult> {
    const where: FindOptionsWhere<KubernetesPVEntity> = {
      clusterId: filter.clusterId,
      organizationId: filter.organizationId,
    };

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
      pvs: entities.map((e) => PVMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findByName(
    clusterId: string,
    name: string,
  ): Promise<KubernetesPersistentVolume | null> {
    const entity = await this.repository.findOne({
      where: { clusterId, name },
    });
    if (!entity) return null;
    return PVMapper.toDomain(entity);
  }

  async findAvailable(
    clusterId: string,
    storageClassName: string,
    pagination: PVPagination,
  ): Promise<PVListResult> {
    const [entities, total] = await this.repository.findAndCount({
      where: { clusterId, storageClassName, phase: "Available" },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { name: "ASC" },
    });

    return {
      pvs: entities.map((e) => PVMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(pv: KubernetesPersistentVolume): Promise<void> {
    const entity = PVMapper.toEntity(pv);
    await this.repository.save(entity);
  }

  async saveMany(pvs: KubernetesPersistentVolume[]): Promise<void> {
    const entities = pvs.map((p) => PVMapper.toEntity(p));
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

  async countByClusterId(clusterId: string): Promise<number> {
    return this.repository.count({ where: { clusterId } });
  }

  async countByPhase(clusterId: string, phase: PVPhase): Promise<number> {
    return this.repository.count({ where: { clusterId, phase } });
  }

  async getTotalCapacityBytes(clusterId: string): Promise<number> {
    const entities = await this.repository.find({ where: { clusterId } });
    return entities.reduce((total, entity) => {
      const pv = PVMapper.toDomain(entity);
      return total + pv.getCapacityBytes();
    }, 0);
  }
}
