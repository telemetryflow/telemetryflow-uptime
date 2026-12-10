import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { RemediationActionEntity } from "../entities/RemediationAction.entity";
import type { IRemediationActionRepository } from "../../domain/repositories/IRemediationActionRepository";
import { RemediationAction } from "../../domain/entities/RemediationAction";

@Injectable()
export class RemediationActionRepository implements IRemediationActionRepository {
  constructor(
    @InjectRepository(RemediationActionEntity)
    private readonly repo: Repository<RemediationActionEntity>,
  ) {}

  private toAggregate(entity: RemediationActionEntity): RemediationAction {
    return new RemediationAction({
      id: entity.id,
      planId: entity.planId,
      sequenceOrder: entity.sequenceOrder,
      actionType: entity.actionType as any,
      title: entity.title,
      description: entity.description,
      parameters: entity.parameters,
      status: entity.status as any,
      startedAt: entity.startedAt,
      completedAt: entity.completedAt,
      failureReason: entity.failureReason,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  async findByPlanId(planId: string): Promise<RemediationAction[]> {
    const entities = await this.repo.find({
      where: { planId },
      order: { sequenceOrder: "ASC" },
    });
    return entities.map((e) => this.toAggregate(e));
  }

  async findById(id: string): Promise<RemediationAction | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toAggregate(entity) : null;
  }

  async saveMany(actions: RemediationAction[]): Promise<RemediationAction[]> {
    const entities = actions.map((a) => ({
      id: a.id,
      planId: a.planId,
      sequenceOrder: a.sequenceOrder,
      actionType: a.actionType,
      title: a.title,
      description: a.description,
      parameters: a.parameters ?? {},
      status: a.status,
      startedAt: a.startedAt,
      completedAt: a.completedAt,
      failureReason: a.failureReason,
    }));
    const saved = await this.repo.save(entities as any);
    return saved.map((e: RemediationActionEntity) => this.toAggregate(e));
  }

  async update(action: RemediationAction): Promise<RemediationAction> {
    await this.repo.update(action.id, {
      status: action.status,
      startedAt: action.startedAt,
      completedAt: action.completedAt,
      failureReason: action.failureReason,
    });
    const updated = await this.repo.findOneOrFail({ where: { id: action.id } });
    return this.toAggregate(updated);
  }
}
