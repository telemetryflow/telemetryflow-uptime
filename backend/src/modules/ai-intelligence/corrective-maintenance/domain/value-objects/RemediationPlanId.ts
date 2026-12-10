import { DomainError } from "@/shared/errors";
export class RemediationPlanId {
  constructor(private readonly value: string) {
    if (!value) throw new DomainError("RemediationPlanId cannot be empty", "REMEDIATIONPLANID_CANNOT_BE_EMPTY");
  }

  toString(): string {
    return this.value;
  }

  equals(other: RemediationPlanId): boolean {
    return this.value === other.value;
  }
}
