/**
 * DetectionRule Repository Implementation
 * PostgreSQL repository using TypeORM
 */
import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, Like } from "typeorm";
import { DetectionRuleEntity } from "../entities/DetectionRule.entity";
import type { IDetectionRuleRepository } from "../../domain/repositories/IDetectionRuleRepository";
import { DetectionRule } from "../../domain/aggregates/DetectionRule";
import type { BaselineConfig } from "../../domain/value-objects/BaselineConfig";

@Injectable()
export class DetectionRuleRepository implements IDetectionRuleRepository {
  private readonly logger = new Logger(DetectionRuleRepository.name);

  constructor(
    @InjectRepository(DetectionRuleEntity)
    private readonly repo: Repository<DetectionRuleEntity>,
  ) {}

  private toAggregate(entity: DetectionRuleEntity): DetectionRule {
    const baselineConfig: BaselineConfig = {
      lookbackWeeks: entity.lookbackWeeks,
      temporalSegmentation: entity.temporalSegmentation,
      warningSigma: entity.warningSigma,
      criticalSigma: entity.criticalSigma,
      minDataPoints: entity.minDataPoints,
      stddevFloor: entity.stddevFloor,
    };

    return new DetectionRule({
      id: entity.id,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      name: entity.name,
      metricName: entity.metricName,
      signalType: entity.signalType,
      detectionMethod: entity.detectionMethod,
      baselineConfig,
      createAlertOnAnomaly: entity.createAlertOnAnomaly,
      notificationChannelIds: entity.notificationChannelIds ?? [],
      state: entity.state as any,
      baselineStatus: entity.baselineStatus as any,
      lastEvaluatedAt: entity.lastEvaluatedAt,
      lastErrorMessage: entity.lastErrorMessage,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  private toEntity(rule: DetectionRule): Partial<DetectionRuleEntity> {
    const config = rule.baselineConfig;
    return {
      organizationId: rule.organizationId,
      workspaceId: rule.workspaceId,
      name: rule.name,
      metricName: rule.metricName,
      signalType: rule.signalType,
      detectionMethod: rule.detectionMethod,
      lookbackWeeks: config.lookbackWeeks,
      temporalSegmentation: config.temporalSegmentation,
      warningSigma: config.warningSigma,
      criticalSigma: config.criticalSigma,
      minDataPoints: config.minDataPoints,
      stddevFloor: config.stddevFloor,
      createAlertOnAnomaly: rule.createAlertOnAnomaly,
      notificationChannelIds: rule.notificationChannelIds,
      state: rule.state,
      baselineStatus: rule.baselineStatus,
      lastEvaluatedAt: rule.lastEvaluatedAt,
      lastErrorMessage: rule.lastErrorMessage,
    };
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<DetectionRule | null> {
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
    state?: string,
  ): Promise<{ items: DetectionRule[]; total: number }> {
    const where: any = { organizationId, deletedAt: IsNull() };
    if (search) where.name = Like(`%${search}%`);
    if (state) where.state = state;

    const [entities, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: "DESC" },
    });

    return { items: entities.map((e) => this.toAggregate(e)), total };
  }

  async findEnabled(organizationId?: string): Promise<DetectionRule[]> {
    const where: any = { state: "active", deletedAt: IsNull() };
    if (organizationId) where.organizationId = organizationId;

    const entities = await this.repo.find({ where });
    return entities.map((e) => this.toAggregate(e));
  }

  async findStaleBaselines(): Promise<DetectionRule[]> {
    const entities = await this.repo.find({
      where: [
        { baselineStatus: "stale", deletedAt: IsNull() },
        { baselineStatus: "pending", deletedAt: IsNull() },
      ],
    });
    return entities.map((e) => this.toAggregate(e));
  }

  async save(rule: DetectionRule): Promise<DetectionRule> {
    const data = this.toEntity(rule);
    const saved = await this.repo.save({
      ...data,
      id: rule.id || undefined,
    } as any);
    return this.toAggregate(saved);
  }

  async update(rule: DetectionRule): Promise<DetectionRule> {
    const data = this.toEntity(rule);
    await this.repo.update(rule.id, data);
    const updated = await this.repo.findOneOrFail({ where: { id: rule.id } });
    return this.toAggregate(updated);
  }

  async delete(id: string, organizationId: string): Promise<void> {
    await this.repo.softDelete({ id, organizationId });
  }
}
