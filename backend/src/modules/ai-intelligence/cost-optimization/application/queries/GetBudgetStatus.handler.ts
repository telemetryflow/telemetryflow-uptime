import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetBudgetStatusQuery } from "./GetBudgetStatus.query";
import { COST_BUDGET_REPOSITORY, type ICostBudgetRepository } from "../../domain/repositories/ICostBudgetRepository";
import { BudgetTrackingService } from "../services/BudgetTracking.service";

@QueryHandler(GetBudgetStatusQuery)
export class GetBudgetStatusHandler implements IQueryHandler<GetBudgetStatusQuery> {
  constructor(
    @Inject(COST_BUDGET_REPOSITORY) private readonly repo: ICostBudgetRepository,
    private readonly budgetTracking: BudgetTrackingService,
  ) {}

  async execute(q: GetBudgetStatusQuery) {
    const budget = await this.repo.findById(q.id, q.organizationId);
    if (!budget) throw new NotFoundException("Cost budget not found");

    const range = this.budgetTracking.computePeriodRange(budget.period);
    const percentage = budget.amount > 0 ? (budget.currentSpend / budget.amount) * 100 : 0;

    return {
      budgetId: budget.id,
      budgetName: budget.name,
      amount: budget.amount,
      currentSpend: budget.currentSpend,
      percentage,
      status: budget.status,
      period: budget.period,
      periodFrom: range.from.toISOString(),
      periodTo: range.to.toISOString(),
      thresholds: budget.thresholds.map((t) => ({
        ...t,
        triggered: percentage >= t.percentage,
      })),
    };
  }
}
