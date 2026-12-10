import { ICommand } from "@nestjs/cqrs";

export class DeleteCostBudgetCommand implements ICommand {
  constructor(public readonly id: string, public readonly organizationId: string) {}
}
