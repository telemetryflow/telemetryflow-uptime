export class CostBudgetDto {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  amount: number;
  currency: string;
  period: string;
  scope: Record<string, any>;
  thresholds: { level: string; percentage: number }[];
  status: string;
  currentSpend: number;
  lastEvaluatedAt?: Date;
  isEnabled: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
