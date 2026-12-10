import type { CostBudget } from "../aggregates/CostBudget";

export const COST_BUDGET_REPOSITORY = Symbol("COST_BUDGET_REPOSITORY");

export interface ICostBudgetRepository {
  findById(id: string, organizationId: string): Promise<CostBudget | null>;
  findAll(
    organizationId: string,
    page?: number,
    pageSize?: number,
  ): Promise<{ items: CostBudget[]; total: number }>;
  findActive(organizationId?: string): Promise<CostBudget[]>;
  save(budget: CostBudget): Promise<CostBudget>;
  update(budget: CostBudget): Promise<CostBudget>;
  delete(id: string, organizationId: string): Promise<void>;
}
