import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, Between, MoreThanOrEqual, LessThanOrEqual } from "typeorm";
import { RemediationPlanEntity } from "../entities/RemediationPlan.entity";
import type {
  IRemediationPlanRepository,
  RemediationPlanFilter,
} from "../../domain/repositories/IRemediationPlanRepository";
import { RemediationPlan } from "../../domain/aggregates/RemediationPlan";
import { RemediationAction } from "../../domain/entities/RemediationAction";
import { PlanStatus } from "../../domain/value-objects/PlanStatus";

@Injectable()
export class RemediationPlanRepository implements IRemediationPlanRepository {
  private readonly logger = new Logger(RemediationPlanRepository.name);

  constructor(
    @InjectRepository(RemediationPlanEntity)
    private readonly repo: Repository<RemediationPlanEntity>,
  ) {}

  private toAggregate(entity: RemediationPlanEntity): RemediationPlan {
    const actions = (entity.actions ?? []).map(
      (a) =>
        new RemediationAction({
          id: a.id,
          planId: a.planId,
          sequenceOrder: a.sequenceOrder,
          actionType: a.actionType as any,
          title: a.title,
          description: a.description,
          parameters: a.parameters,
          status: a.status as any,
          startedAt: a.startedAt,
          completedAt: a.completedAt,
          failureReason: a.failureReason,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
        }),
    );

    return new RemediationPlan({
      id: entity.id,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      triggerType: entity.triggerType as any,
      triggerSourceId: entity.triggerSourceId,
      triggerContext: entity.triggerContext,
      title: entity.title,
      description: entity.description,
      rootCauseHypothesis: entity.rootCauseHypothesis,
      riskLevel: entity.riskLevel as any,
      status: entity.status as any,
      llmProviderId: entity.llmProviderId,
      llmModel: entity.llmModel,
      llmTokensUsed: entity.llmTokensUsed,
      llmLatencyMs: entity.llmLatencyMs,
      approvedBy: entity.approvedBy,
      approvedAt: entity.approvedAt,
      rejectedBy: entity.rejectedBy,
      rejectedAt: entity.rejectedAt,
      completedAt: entity.completedAt,
      failedAt: entity.failedAt,
      failureReason: entity.failureReason,
      notifyOnCreate: entity.notifyOnCreate,
      actions,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  private toEntity(plan: RemediationPlan): Partial<RemediationPlanEntity> {
    return {
      organizationId: plan.organizationId,
      workspaceId: plan.workspaceId,
      triggerType: plan.triggerType,
      triggerSourceId: plan.triggerSourceId,
      triggerContext: plan.triggerContext,
      title: plan.title,
      description: plan.description,
      rootCauseHypothesis: plan.rootCauseHypothesis,
      riskLevel: plan.riskLevel,
      status: plan.status,
      llmProviderId: plan.llmProviderId,
      llmModel: plan.llmModel,
      llmTokensUsed: plan.llmTokensUsed,
      llmLatencyMs: plan.llmLatencyMs,
      approvedBy: plan.approvedBy,
      approvedAt: plan.approvedAt,
      rejectedBy: plan.rejectedBy,
      rejectedAt: plan.rejectedAt,
      completedAt: plan.completedAt,
      failedAt: plan.failedAt,
      failureReason: plan.failureReason,
      notifyOnCreate: plan.notifyOnCreate,
    };
  }

  async findById(id: string, organizationId: string): Promise<RemediationPlan | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
      relations: ["actions"],
      order: { actions: { sequenceOrder: "ASC" } },
    });
    return entity ? this.toAggregate(entity) : null;
  }

  async findAll(
    organizationId: string,
    filter: RemediationPlanFilter = {},
  ): Promise<{ items: RemediationPlan[]; total: number }> {
    const where: any = { organizationId, deletedAt: IsNull() };
    if (filter.status) where.status = filter.status;
    if (filter.triggerType) where.triggerType = filter.triggerType;
    if (filter.riskLevel) where.riskLevel = filter.riskLevel;
    if (filter.from && filter.to) where.createdAt = Between(filter.from, filter.to);
    else if (filter.from) where.createdAt = MoreThanOrEqual(filter.from);
    else if (filter.to) where.createdAt = LessThanOrEqual(filter.to);

    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;

    const [entities, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: "DESC" },
    });

    return { items: entities.map((e) => this.toAggregate(e)), total };
  }

  async findPendingByTriggerSource(
    organizationId: string,
    triggerSourceId: string,
  ): Promise<RemediationPlan | null> {
    const entity = await this.repo.findOne({
      where: [
        { organizationId, triggerSourceId, status: PlanStatus.PROPOSED, deletedAt: IsNull() },
        { organizationId, triggerSourceId, status: PlanStatus.APPROVED, deletedAt: IsNull() },
        { organizationId, triggerSourceId, status: PlanStatus.EXECUTING, deletedAt: IsNull() },
      ],
    });
    return entity ? this.toAggregate(entity) : null;
  }

  async save(plan: RemediationPlan): Promise<RemediationPlan> {
    const data = this.toEntity(plan);
    const saved = await this.repo.save({ ...data, id: plan.id } as any);
    return this.toAggregate(saved);
  }

  async update(plan: RemediationPlan): Promise<RemediationPlan> {
    const data = this.toEntity(plan);
    await this.repo.update(plan.id, data);
    const updated = await this.repo.findOneOrFail({
      where: { id: plan.id },
      relations: ["actions"],
      order: { actions: { sequenceOrder: "ASC" } },
    });
    return this.toAggregate(updated);
  }
}
