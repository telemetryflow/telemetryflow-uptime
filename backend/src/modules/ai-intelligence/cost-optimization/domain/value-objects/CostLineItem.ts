export interface CostLineItem {
  timestamp: Date;
  cloudAccountId: string;
  provider: string;
  serviceName: string;
  serviceCategory: string;
  region: string;
  resourceId: string;
  usageAmount: number;
  usageUnit: string;
  costAmount: number;
  costCurrency: string;
  costUsd: number;
  pricingModel: "on-demand" | "reserved" | "spot" | "savings-plan";
  allocationTags: Record<string, string>;
}
