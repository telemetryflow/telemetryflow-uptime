export class CostTrendPointDto {
  date: string;
  provider: string;
  totalCostUsd: number;
}

export class CostTrendDto {
  points: CostTrendPointDto[];
  from: string;
  to: string;
  granularity: string;
}
