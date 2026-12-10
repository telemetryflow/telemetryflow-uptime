import { DomainError } from "@/shared/errors";
export class CostBudgetId {
  constructor(private readonly value: string) {
    if (!value) throw new DomainError("CostBudgetId cannot be empty", "COSTBUDGETID_CANNOT_BE_EMPTY");
  }

  toString(): string {
    return this.value;
  }
}
