export class BudgetThresholdCrossedEvent {
  constructor(
    public readonly budgetId: string,
    public readonly organizationId: string,
    public readonly budgetName: string,
    public readonly currentSpend: number,
    public readonly budgetAmount: number,
    public readonly percentageUsed: number,
    public readonly thresholdLevel: string,
    public readonly period: string,
    public readonly crossedAt: Date,
  ) {}
}
