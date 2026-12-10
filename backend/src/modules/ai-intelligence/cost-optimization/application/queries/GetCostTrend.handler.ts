import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetCostTrendQuery } from "./GetCostTrend.query";
import { CostAggregationService } from "../services/CostAggregation.service";

@QueryHandler(GetCostTrendQuery)
export class GetCostTrendHandler implements IQueryHandler<GetCostTrendQuery> {
  constructor(private readonly costAgg: CostAggregationService) {}

  async execute(q: GetCostTrendQuery) {
    const points = await this.costAgg.getTrend({
      organizationId: q.organizationId,
      from: q.from,
      to: q.to,
      providers: q.providers,
    });
    const days = Math.ceil((q.to.getTime() - q.from.getTime()) / 86400000);
    return {
      points,
      from: q.from.toISOString(),
      to: q.to.toISOString(),
      granularity: days > 32 ? "monthly" : "daily",
    };
  }
}
