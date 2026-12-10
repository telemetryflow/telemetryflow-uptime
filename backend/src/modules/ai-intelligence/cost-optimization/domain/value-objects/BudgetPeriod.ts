import { DomainError } from "@/shared/errors";
export type BudgetPeriodType =
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "annual";

export class BudgetPeriod {
  constructor(private readonly value: BudgetPeriodType) {}

  static from(value: string): BudgetPeriod {
    const valid: BudgetPeriodType[] = [
      "daily",
      "weekly",
      "monthly",
      "quarterly",
      "annual",
    ];
    if (!valid.includes(value as BudgetPeriodType)) {
      throw new DomainError(`Invalid BudgetPeriod: ${value}`, "INVALID_BUDGETPERIOD");
    }
    return new BudgetPeriod(value as BudgetPeriodType);
  }

  toString(): string {
    return this.value;
  }
}
