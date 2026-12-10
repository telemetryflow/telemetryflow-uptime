import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetCostBreakdownQuery } from "./GetCostBreakdown.query";
import { CostAggregationService } from "../services/CostAggregation.service";

@QueryHandler(GetCostBreakdownQuery)
export class GetCostBreakdownHandler implements IQueryHandler<GetCostBreakdownQuery> {
  constructor(private readonly costAgg: CostAggregationService) {}

  async execute(q: GetCostBreakdownQuery) {
    const items = await this.costAgg.getBreakdown(
      {
        organizationId: q.organizationId,
        from: q.from,
        to: q.to,
        providers: q.providers,
      },
      q.groupBy,
    );
    return {
      items,
      totalCostUsd: items.reduce((s, i) => s + i.totalCostUsd, 0),
      from: q.from.toISOString(),
      to: q.to.toISOString(),
    };
  }
}
