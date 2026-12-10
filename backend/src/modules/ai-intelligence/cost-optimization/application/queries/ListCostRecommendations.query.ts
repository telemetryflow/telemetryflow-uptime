import { IQuery } from "@nestjs/cqrs";

export class ListCostRecommendationsQuery implements IQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page = 1,
    public readonly pageSize = 20,
    public readonly category?: string,
    public readonly provider?: string,
    public readonly status?: string,
  ) {}
}
