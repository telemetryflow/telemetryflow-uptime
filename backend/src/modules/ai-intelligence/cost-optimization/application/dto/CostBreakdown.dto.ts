export class CostBreakdownItemDto {
  provider: string;
  serviceName: string;
  serviceCategory: string;
  region: string;
  pricingModel: string;
  totalCostUsd: number;
  totalUsage: number;
}

export class CostBreakdownDto {
  items: CostBreakdownItemDto[];
  totalCostUsd: number;
  from: string;
  to: string;
}
