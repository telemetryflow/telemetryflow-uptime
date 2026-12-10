import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListCostBudgetsQuery } from "./ListCostBudgets.query";
import {
  COST_BUDGET_REPOSITORY,
  type ICostBudgetRepository,
} from "../../domain/repositories/ICostBudgetRepository";

@QueryHandler(ListCostBudgetsQuery)
export class ListCostBudgetsHandler implements IQueryHandler<ListCostBudgetsQuery> {
  constructor(
    @Inject(COST_BUDGET_REPOSITORY)
    private readonly repo: ICostBudgetRepository,
  ) {}

  async execute(q: ListCostBudgetsQuery) {
    return this.repo.findAll(q.organizationId, q.page, q.pageSize);
  }
}
