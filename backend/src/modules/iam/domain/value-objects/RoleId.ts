import { randomUUID } from 'crypto';
import { DomainError } from "@/shared/errors";

export class RoleId {
  private constructor(private readonly value: string) {
    if (!value || value.trim().length === 0) {
      throw new DomainError('RoleId cannot be empty', "ROLEID_CANNOT_BE_EMPTY");
    }
  }

  static create(id?: string): RoleId {
    return new RoleId(id || randomUUID());
  }

  getValue(): string {
    return this.value;
  }

  equals(other: RoleId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
