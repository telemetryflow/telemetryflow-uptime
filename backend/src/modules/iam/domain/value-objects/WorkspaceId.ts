import { randomUUID } from 'crypto';
import { DomainError } from "@/shared/errors";

export class WorkspaceId {
  private constructor(private readonly value: string) {
    if (!value || value.trim().length === 0) {
      throw new DomainError('WorkspaceId cannot be empty', "WORKSPACEID_CANNOT_BE_EMPTY");
    }
  }

  static create(id?: string): WorkspaceId {
    return new WorkspaceId(id || randomUUID());
  }

  getValue(): string {
    return this.value;
  }

  equals(other: WorkspaceId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
