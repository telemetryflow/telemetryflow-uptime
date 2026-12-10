import { IQuery } from "@nestjs/cqrs";

export class GetBudgetStatusQuery implements IQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
