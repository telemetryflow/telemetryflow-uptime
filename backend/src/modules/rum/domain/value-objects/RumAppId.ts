import { v4 as uuidv4 } from 'uuid';
import { DomainError } from "@/shared/errors";

/**
 * RumAppId — value object wrapping the rum_apps UUID primary key.
 * Pure domain (no framework imports).
 */
export class RumAppId {
  private constructor(private readonly value: string) {
    if (!value || value.trim() === '') {
      throw new DomainError('RumAppId cannot be empty', "RUMAPPID_CANNOT_BE_EMPTY");
    }
  }

  static create(): RumAppId {
    return new RumAppId(uuidv4());
  }

  static fromString(value: string): RumAppId {
    return new RumAppId(value);
  }

  getValue(): string {
    return this.value;
  }

  equals(other: RumAppId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
