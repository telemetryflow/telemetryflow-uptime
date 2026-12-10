import { randomUUID } from "crypto";
import { DomainError } from "@/shared/errors";

export class OrganizationId {
  private constructor(private readonly value: string) {
    if (!value || value.trim().length === 0) {
      throw new DomainError("OrganizationId cannot be empty", "ORGANIZATIONID_CANNOT_BE_EMPTY");
    }
  }

  static create(id?: string): OrganizationId {
    if (id !== undefined && id.trim() === '') {
      throw new DomainError('OrganizationId cannot be empty', "ORGANIZATIONID_CANNOT_BE_EMPTY");
    }
    return new OrganizationId(id || randomUUID());
  }

  getValue(): string {
    return this.value;
  }

  equals(other: OrganizationId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
