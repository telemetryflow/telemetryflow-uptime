export interface BudgetScope {
  accounts?: string[];
  tags?: Record<string, string>;
  services?: string[];
  providers?: string[];
  regions?: string[];
}
