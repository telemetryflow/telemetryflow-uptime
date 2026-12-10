import { Injectable, Inject, Logger } from "@nestjs/common";
import {
  COST_BUDGET_REPOSITORY,
  type ICostBudgetRepository,
} from "../../domain/repositories/ICostBudgetRepository";
import {
  COST_DATA_REPOSITORY,
  type ICostDataRepository,
} from "../../domain/repositories/ICostDataRepository";
import type { CostBudget } from "../../domain/aggregates/CostBudget";

export interface BudgetPeriodRange {
  from: Date;
  to: Date;
}

@Injectable()
export class BudgetTrackingService {
  private readonly logger = new Logger(BudgetTrackingService.name);

  constructor(
    @Inject(COST_BUDGET_REPOSITORY)
    private readonly budgetRepo: ICostBudgetRepository,
    @Inject(COST_DATA_REPOSITORY)
    private readonly costDataRepo: ICostDataRepository,
  ) {}

  computePeriodRange(
    period: string,
    referenceDate = new Date(),
  ): BudgetPeriodRange {
    const now = new Date(referenceDate);
    switch (period) {
      case "daily":
        return { from: this.startOfDay(now), to: this.endOfDay(now) };
      case "weekly": {
        const day = now.getDay();
        const from = new Date(now);
        from.setDate(now.getDate() - day);
        from.setHours(0, 0, 0, 0);
        const to = new Date(from);
        to.setDate(from.getDate() + 6);
        to.setHours(23, 59, 59, 999);
        return { from, to };
      }
      case "monthly":
        return {
          from: new Date(now.getFullYear(), now.getMonth(), 1),
          to: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59),
        };
      case "quarterly": {
        const q = Math.floor(now.getMonth() / 3);
        return {
          from: new Date(now.getFullYear(), q * 3, 1),
          to: new Date(now.getFullYear(), (q + 1) * 3, 0, 23, 59, 59),
        };
      }
      case "annual":
        return {
          from: new Date(now.getFullYear(), 0, 1),
          to: new Date(now.getFullYear(), 11, 31, 23, 59, 59),
        };
      default:
        return {
          from: new Date(now.getFullYear(), now.getMonth(), 1),
          to: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59),
        };
    }
  }

  async evaluateBudget(
    budget: CostBudget,
  ): Promise<{ spend: number; percentage: number; status: string }> {
    const range = this.computePeriodRange(budget.period);
    const filter: any = {
      organizationId: budget.organizationId,
      from: range.from,
      to: range.to,
    };

    if (budget.scope.providers?.length)
      filter.providers = budget.scope.providers;
    if (budget.scope.accounts?.length) filter.accounts = budget.scope.accounts;
    if (budget.scope.services?.length) filter.services = budget.scope.services;

    const spend = await this.costDataRepo.queryCurrentSpend(filter);
    const percentage = budget.amount > 0 ? (spend / budget.amount) * 100 : 0;
    const newStatus = budget.evaluate(spend);
    await this.budgetRepo.update(budget);
    return { spend, percentage, status: newStatus };
  }

  private startOfDay(d: Date): Date {
    const r = new Date(d);
    r.setHours(0, 0, 0, 0);
    return r;
  }

  private endOfDay(d: Date): Date {
    const r = new Date(d);
    r.setHours(23, 59, 59, 999);
    return r;
  }
}
