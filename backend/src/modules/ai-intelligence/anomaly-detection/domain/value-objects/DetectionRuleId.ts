import { DomainError } from "@/shared/errors";
/**
 * DetectionRuleId Value Object
 */
export class DetectionRuleId {
  constructor(readonly value: string) {
    if (!value || value.trim().length === 0) {
      throw new DomainError("DetectionRuleId cannot be empty", "DETECTIONRULEID_CANNOT_BE_EMPTY");
    }
  }

  equals(other: DetectionRuleId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
