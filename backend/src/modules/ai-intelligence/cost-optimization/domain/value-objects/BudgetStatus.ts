import { DomainError } from "@/shared/errors";
export type BudgetStatusType = "ok" | "warning" | "critical" | "exceeded";

export class BudgetStatus {
  constructor(private readonly value: BudgetStatusType) {}

  static from(value: string): BudgetStatus {
    const valid: BudgetStatusType[] = ["ok", "warning", "critical", "exceeded"];
    if (!valid.includes(value as BudgetStatusType)) {
      throw new DomainError(`Invalid BudgetStatus: ${value}`, "INVALID_BUDGETSTATUS");
    }
    return new BudgetStatus(value as BudgetStatusType);
  }

  toString(): string {
    return this.value;
  }
}
