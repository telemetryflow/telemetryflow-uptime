export class CostRecommendationDto {
  id: string;
  organizationId: string;
  category: string;
  title: string;
  description?: string;
  estimatedMonthlySavings?: number;
  confidenceScore?: number;
  provider?: string;
  affectedResources: Record<string, any>[];
  status: string;
  createdAt?: Date;
  updatedAt?: Date;
}
