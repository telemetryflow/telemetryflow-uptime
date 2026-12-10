import { IQuery } from "@nestjs/cqrs";

export class GetCostBreakdownQuery implements IQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly groupBy: string[],
    public readonly providers?: string[],
  ) {}
}
