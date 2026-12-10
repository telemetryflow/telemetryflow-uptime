import { IQuery } from "@nestjs/cqrs";

export class GetCostRecommendationQuery implements IQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
