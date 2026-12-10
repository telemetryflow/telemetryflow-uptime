import { randomUUID } from 'crypto';
import { DomainError } from "@/shared/errors";

export class PermissionId {
  private constructor(private readonly value: string) {
    if (!value || value.trim().length === 0) {
      throw new DomainError('PermissionId cannot be empty', "PERMISSIONID_CANNOT_BE_EMPTY");
    }
  }

  static create(id?: string): PermissionId {
    return new PermissionId(id || randomUUID());
  }

  getValue(): string {
    return this.value;
  }

  equals(other: PermissionId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
