import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdateCostBudgetCommand } from "./UpdateCostBudget.command";
import { COST_BUDGET_REPOSITORY, type ICostBudgetRepository } from "../../domain/repositories/ICostBudgetRepository";

@CommandHandler(UpdateCostBudgetCommand)
export class UpdateCostBudgetHandler implements ICommandHandler<UpdateCostBudgetCommand> {
  constructor(@Inject(COST_BUDGET_REPOSITORY) private readonly repo: ICostBudgetRepository) {}

  async execute(cmd: UpdateCostBudgetCommand) {
    const budget = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!budget) throw new NotFoundException("Cost budget not found");
    budget.update({ name: cmd.name, amount: cmd.amount, currency: cmd.currency, period: cmd.period, scope: cmd.scope, thresholds: cmd.thresholds, isEnabled: cmd.isEnabled });
    return this.repo.update(budget);
  }
}
