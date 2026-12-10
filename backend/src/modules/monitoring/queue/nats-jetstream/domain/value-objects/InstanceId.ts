import { v4 as uuidv4 } from 'uuid';
import { DomainError } from '@/shared/errors';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * InstanceId Value Object
 *
 * Strongly-typed UUID wrapper for NATS JetStream instance identifiers.
 */
export class InstanceId {
  private constructor(private readonly value: string) {
    if (!UUID_REGEX.test(value)) {
      throw new DomainError(`Invalid InstanceId: "${value}" is not a valid UUID`, 'INVALID_INSTANCE_ID');
    }
  }

  static generate(): InstanceId {
    return new InstanceId(uuidv4());
  }

  static fromString(id: string): InstanceId {
    return new InstanceId(id);
  }

  toString(): string {
    return this.value;
  }

  valueOf(): string {
    return this.value;
  }

  equals(other: InstanceId): boolean {
    return this.value === other.value;
  }
}
