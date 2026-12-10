export class BudgetStatusDto {
  budgetId: string;
  budgetName: string;
  amount: number;
  currentSpend: number;
  percentage: number;
  status: string;
  period: string;
  periodFrom: string;
  periodTo: string;
  thresholds: { level: string; percentage: number; triggered: boolean }[];
}
