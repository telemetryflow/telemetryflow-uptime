import { randomUUID } from "crypto";
import { DomainError } from "@/shared/errors";

export class RegionId {
  private constructor(private readonly value: string) {
    if (!value || value.trim().length === 0) {
      throw new DomainError("RegionId cannot be empty", "REGIONID_CANNOT_BE_EMPTY");
    }
  }

  static create(id?: string): RegionId {
    return new RegionId(id || randomUUID());
  }

  getValue(): string {
    return this.value;
  }

  equals(other: RegionId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
