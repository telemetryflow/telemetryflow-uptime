import { IQuery } from "@nestjs/cqrs";

export class ListCostBudgetsQuery implements IQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page = 1,
    public readonly pageSize = 20,
  ) {}
}
