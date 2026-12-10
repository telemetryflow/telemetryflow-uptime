import type { CostLineItem } from "../value-objects/CostLineItem";

export const COST_DATA_REPOSITORY = Symbol("COST_DATA_REPOSITORY");

export interface CostDataFilter {
  organizationId: string;
  workspaceId?: string;
  from: Date;
  to: Date;
  providers?: string[];
  accounts?: string[];
  services?: string[];
  regions?: string[];
}

export interface CostDataPoint {
  date: string;
  provider: string;
  serviceName: string;
  serviceCategory: string;
  region: string;
  pricingModel: string;
  totalCostUsd: number;
  totalUsage: number;
  lineCount: number;
}

export interface ICostDataRepository {
  insert(items: CostLineItem[]): Promise<void>;
  queryBreakdown(
    filter: CostDataFilter,
    groupBy: string[],
  ): Promise<CostDataPoint[]>;
  queryTrend(
    filter: CostDataFilter,
    granularity: "daily" | "monthly",
  ): Promise<CostDataPoint[]>;
  queryByProvider(
    filter: CostDataFilter,
  ): Promise<{ provider: string; totalCostUsd: number }[]>;
  queryTopServices(
    filter: CostDataFilter,
    limit?: number,
  ): Promise<{ serviceName: string; provider: string; totalCostUsd: number }[]>;
  queryCurrentSpend(filter: CostDataFilter): Promise<number>;
  queryDailySpend(
    organizationId: string,
    provider: string,
    days: number,
  ): Promise<{ day: string; totalCostUsd: number }[]>;
}
