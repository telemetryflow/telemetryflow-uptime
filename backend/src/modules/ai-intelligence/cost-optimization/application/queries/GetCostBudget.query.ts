import { IQuery } from "@nestjs/cqrs";

export class GetCostBudgetQuery implements IQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
