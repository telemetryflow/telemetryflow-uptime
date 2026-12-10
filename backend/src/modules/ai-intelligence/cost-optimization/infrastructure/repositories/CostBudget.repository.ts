import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { CostBudgetEntity } from "../entities/CostBudget.entity";
import type { ICostBudgetRepository } from "../../domain/repositories/ICostBudgetRepository";
import { CostBudget } from "../../domain/aggregates/CostBudget";

@Injectable()
export class CostBudgetRepository implements ICostBudgetRepository {
  constructor(
    @InjectRepository(CostBudgetEntity)
    private readonly repo: Repository<CostBudgetEntity>,
  ) {}

  private toAggregate(e: CostBudgetEntity): CostBudget {
    return new CostBudget({
      id: e.id,
      organizationId: e.organizationId,
      workspaceId: e.workspaceId,
      name: e.name,
      amount: Number(e.amount),
      currency: e.currency,
      period: e.period,
      scope: e.scope ?? {},
      thresholds: e.thresholds ?? [
        { level: "warning", percentage: 80 },
        { level: "critical", percentage: 100 },
      ],
      status: e.status as any,
      currentSpend: Number(e.currentSpend ?? 0),
      lastEvaluatedAt: e.lastEvaluatedAt,
      isEnabled: e.isEnabled,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      deletedAt: e.deletedAt,
    });
  }

  private toPartial(b: CostBudget): Partial<CostBudgetEntity> {
    return {
      organizationId: b.organizationId,
      workspaceId: b.workspaceId,
      name: b.name,
      amount: b.amount,
      currency: b.currency,
      period: b.period,
      scope: b.scope as any,
      thresholds: b.thresholds,
      status: b.status,
      currentSpend: b.currentSpend,
      lastEvaluatedAt: b.lastEvaluatedAt,
      isEnabled: b.isEnabled,
    };
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<CostBudget | null> {
    const e = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    return e ? this.toAggregate(e) : null;
  }

  async findAll(
    organizationId: string,
    page = 1,
    pageSize = 20,
  ): Promise<{ items: CostBudget[]; total: number }> {
    const [entities, total] = await this.repo.findAndCount({
      where: { organizationId, deletedAt: IsNull() },
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: "DESC" },
    });
    return { items: entities.map((e) => this.toAggregate(e)), total };
  }

  async findActive(organizationId?: string): Promise<CostBudget[]> {
    const where: any = { isEnabled: true, deletedAt: IsNull() };
    if (organizationId) where.organizationId = organizationId;
    const entities = await this.repo.find({ where });
    return entities.map((e) => this.toAggregate(e));
  }

  async save(budget: CostBudget): Promise<CostBudget> {
    const saved = await this.repo.save({
      ...this.toPartial(budget),
      id: budget.id || undefined,
    } as any);
    return this.toAggregate(saved);
  }

  async update(budget: CostBudget): Promise<CostBudget> {
    await this.repo.update(budget.id, this.toPartial(budget));
    const updated = await this.repo.findOneOrFail({ where: { id: budget.id } });
    return this.toAggregate(updated);
  }

  async delete(id: string, organizationId: string): Promise<void> {
    await this.repo.softDelete({ id, organizationId });
  }
}
