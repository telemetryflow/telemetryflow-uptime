import { IQuery } from "@nestjs/cqrs";

export class GetCostByProviderQuery implements IQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
  ) {}
}
