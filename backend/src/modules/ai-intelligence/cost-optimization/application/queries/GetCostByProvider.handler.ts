import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetCostByProviderQuery } from "./GetCostByProvider.query";
import { CostAggregationService } from "../services/CostAggregation.service";

@QueryHandler(GetCostByProviderQuery)
export class GetCostByProviderHandler implements IQueryHandler<GetCostByProviderQuery> {
  constructor(private readonly costAgg: CostAggregationService) {}

  async execute(q: GetCostByProviderQuery) {
    return this.costAgg.getByProvider({
      organizationId: q.organizationId,
      from: q.from,
      to: q.to,
    });
  }
}
