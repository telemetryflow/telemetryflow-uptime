import { ICommand } from "@nestjs/cqrs";
import type { BudgetScope } from "../../domain/value-objects/BudgetScope";

export class CreateCostBudgetCommand implements ICommand {
  constructor(
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly name: string,
    public readonly amount: number,
    public readonly currency: string,
    public readonly period: string,
    public readonly scope: BudgetScope,
    public readonly thresholds: { level: string; percentage: number }[],
  ) {}
}
