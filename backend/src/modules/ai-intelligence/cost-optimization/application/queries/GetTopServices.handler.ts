import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetTopServicesQuery } from "./GetTopServices.query";
import { CostAggregationService } from "../services/CostAggregation.service";

@QueryHandler(GetTopServicesQuery)
export class GetTopServicesHandler implements IQueryHandler<GetTopServicesQuery> {
  constructor(private readonly costAgg: CostAggregationService) {}

  async execute(q: GetTopServicesQuery) {
    return this.costAgg.getTopServices(
      { organizationId: q.organizationId, from: q.from, to: q.to },
      q.limit,
    );
  }
}
