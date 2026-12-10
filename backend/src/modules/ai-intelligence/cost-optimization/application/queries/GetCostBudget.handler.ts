import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetCostBudgetQuery } from "./GetCostBudget.query";
import {
  COST_BUDGET_REPOSITORY,
  type ICostBudgetRepository,
} from "../../domain/repositories/ICostBudgetRepository";

@QueryHandler(GetCostBudgetQuery)
export class GetCostBudgetHandler implements IQueryHandler<GetCostBudgetQuery> {
  constructor(
    @Inject(COST_BUDGET_REPOSITORY)
    private readonly repo: ICostBudgetRepository,
  ) {}

  async execute(q: GetCostBudgetQuery) {
    const budget = await this.repo.findById(q.id, q.organizationId);
    if (!budget) throw new NotFoundException("Cost budget not found");
    return budget;
  }
}
