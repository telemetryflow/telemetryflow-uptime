import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { DeleteCostBudgetCommand } from "./DeleteCostBudget.command";
import { COST_BUDGET_REPOSITORY, type ICostBudgetRepository } from "../../domain/repositories/ICostBudgetRepository";

@CommandHandler(DeleteCostBudgetCommand)
export class DeleteCostBudgetHandler implements ICommandHandler<DeleteCostBudgetCommand> {
  constructor(@Inject(COST_BUDGET_REPOSITORY) private readonly repo: ICostBudgetRepository) {}

  async execute(cmd: DeleteCostBudgetCommand): Promise<void> {
    await this.repo.delete(cmd.id, cmd.organizationId);
  }
}
