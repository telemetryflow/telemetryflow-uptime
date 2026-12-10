import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { randomUUID } from "crypto";
import { CreateCostBudgetCommand } from "./CreateCostBudget.command";
import { CostBudget } from "../../domain/aggregates/CostBudget";
import { COST_BUDGET_REPOSITORY, type ICostBudgetRepository } from "../../domain/repositories/ICostBudgetRepository";

@CommandHandler(CreateCostBudgetCommand)
export class CreateCostBudgetHandler implements ICommandHandler<CreateCostBudgetCommand> {
  constructor(@Inject(COST_BUDGET_REPOSITORY) private readonly repo: ICostBudgetRepository) {}

  async execute(cmd: CreateCostBudgetCommand): Promise<CostBudget> {
    const budget = new CostBudget({
      id: randomUUID(),
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
      name: cmd.name,
      amount: cmd.amount,
      currency: cmd.currency ?? "USD",
      period: cmd.period,
      scope: cmd.scope ?? {},
      thresholds: cmd.thresholds ?? [{ level: "warning", percentage: 80 }, { level: "critical", percentage: 100 }],
      status: "ok",
      currentSpend: 0,
      isEnabled: true,
    });
    return this.repo.save(budget);
  }
}
