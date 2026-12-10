import { Injectable, Inject } from "@nestjs/common";
import {
  COST_DATA_REPOSITORY,
  type ICostDataRepository,
  type CostDataFilter,
} from "../../domain/repositories/ICostDataRepository";

@Injectable()
export class CostAggregationService {
  constructor(
    @Inject(COST_DATA_REPOSITORY)
    private readonly costDataRepo: ICostDataRepository,
  ) {}

  async getBreakdown(
    filter: CostDataFilter,
    groupBy: string[] = ["provider", "service_name"],
  ) {
    const rangeDays = Math.ceil(
      (filter.to.getTime() - filter.from.getTime()) / 86400000,
    );
    const granularity = rangeDays > 32 ? "monthly" : "daily";
    if (granularity === "monthly") {
      return this.costDataRepo.queryBreakdown(filter, groupBy);
    }
    return this.costDataRepo.queryBreakdown(filter, groupBy);
  }

  async getTrend(filter: CostDataFilter) {
    const rangeDays = Math.ceil(
      (filter.to.getTime() - filter.from.getTime()) / 86400000,
    );
    const granularity = rangeDays > 32 ? "monthly" : "daily";
    return this.costDataRepo.queryTrend(filter, granularity);
  }

  async getByProvider(filter: CostDataFilter) {
    return this.costDataRepo.queryByProvider(filter);
  }

  async getTopServices(filter: CostDataFilter, limit = 10) {
    return this.costDataRepo.queryTopServices(filter, limit);
  }

  async getCurrentSpend(filter: CostDataFilter): Promise<number> {
    return this.costDataRepo.queryCurrentSpend(filter);
  }
}
