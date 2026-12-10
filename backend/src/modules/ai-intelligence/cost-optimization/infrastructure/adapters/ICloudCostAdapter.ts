export interface AdapterCostLineItem {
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

export interface ICloudCostAdapter {
  fetchCostData(
    account: {
      id: string;
      credentials: Record<string, any>;
      config: Record<string, any>;
    },
    dateRange: { from: Date; to: Date },
  ): Promise<AdapterCostLineItem[]>;

  testConnection(
    credentials: Record<string, any>,
  ): Promise<{ success: boolean; message?: string }>;

  getProviderName(): string;
}
