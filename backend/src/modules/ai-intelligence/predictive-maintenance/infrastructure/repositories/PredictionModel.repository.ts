import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, Like } from "typeorm";
import { PredictionModelEntity } from "../entities/PredictionModel.entity";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";
import { PredictionModel } from "../../domain/aggregates/PredictionModel";
import type { ResourceType } from "../../domain/value-objects/ResourceType";
import type { Algorithm } from "../../domain/value-objects/Algorithm";
import type { PredictionHorizon } from "../../domain/value-objects/PredictionHorizon";

@Injectable()
export class PredictionModelRepository implements IPredictionModelRepository {
  private readonly logger = new Logger(PredictionModelRepository.name);

  constructor(
    @InjectRepository(PredictionModelEntity)
    private readonly repo: Repository<PredictionModelEntity>,
  ) {}

  private toAggregate(entity: PredictionModelEntity): PredictionModel {
    return new PredictionModel({
      id: entity.id,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      name: entity.name,
      description: entity.description,
      resourceType: entity.resourceType as ResourceType,
      algorithm: entity.algorithm as Algorithm,
      horizons: entity.horizons as PredictionHorizon[],
      lookbackMultiplier: Number(entity.lookbackMultiplier),
      alertThreshold: Number(entity.alertThreshold),
      holtWintersConfig: entity.holtWintersConfig,
      notificationChannelIds: entity.notificationChannelIds ?? [],
      isEnabled: entity.isEnabled,
      state: entity.state as any,
      lastEvaluatedAt: entity.lastEvaluatedAt,
      errorMessage: entity.errorMessage,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  private toEntity(model: PredictionModel): Partial<PredictionModelEntity> {
    return {
      organizationId: model.organizationId,
      workspaceId: model.workspaceId,
      name: model.name,
      description: model.description,
      resourceType: model.resourceType,
      algorithm: model.algorithm,
      horizons: model.horizons,
      lookbackMultiplier: model.lookbackMultiplier,
      alertThreshold: model.alertThreshold,
      holtWintersConfig: model.holtWintersConfig,
      notificationChannelIds: model.notificationChannelIds,
      isEnabled: model.isEnabled,
      state: model.state,
      lastEvaluatedAt: model.lastEvaluatedAt,
      errorMessage: model.errorMessage,
    };
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<PredictionModel | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    return entity ? this.toAggregate(entity) : null;
  }

  async findAll(
    organizationId: string,
    page = 1,
    pageSize = 20,
    search?: string,
    resourceType?: string,
  ): Promise<{ items: PredictionModel[]; total: number }> {
    const where: any = { organizationId, deletedAt: IsNull() };
    if (search) where.name = Like(`%${search}%`);
    if (resourceType) where.resourceType = resourceType;

    const [entities, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: "DESC" },
    });

    return { items: entities.map((e) => this.toAggregate(e)), total };
  }

  async findEnabled(organizationId?: string): Promise<PredictionModel[]> {
    const where: any = { isEnabled: true, deletedAt: IsNull() };
    if (organizationId) where.organizationId = organizationId;
    const entities = await this.repo.find({ where });
    return entities.map((e) => this.toAggregate(e));
  }

  async save(model: PredictionModel): Promise<PredictionModel> {
    const data = this.toEntity(model);
    const saved = await this.repo.save({
      ...data,
      id: model.id || undefined,
    } as any);
    return this.toAggregate(saved);
  }

  async update(model: PredictionModel): Promise<PredictionModel> {
    const data = this.toEntity(model);
    await this.repo.update(model.id, data);
    const updated = await this.repo.findOneOrFail({ where: { id: model.id } });
    return this.toAggregate(updated);
  }

  async delete(id: string, organizationId: string): Promise<void> {
    await this.repo.softDelete({ id, organizationId });
  }
}
