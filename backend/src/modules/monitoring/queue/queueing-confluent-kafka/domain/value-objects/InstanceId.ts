import { v4 as uuidv4 } from 'uuid';
import { DomainError } from '@/shared/errors';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * InstanceId Value Object
 *
 * Strongly-typed UUID wrapper for Confluent Kafka queueing instance identifiers.
 * Accepts any 8-4-4-4-12 hex string (matching PostgreSQL's UUID column behavior).
 */
export class InstanceId {
  private constructor(private readonly value: string) {
    if (!UUID_REGEX.test(value)) {
      throw new DomainError(`Invalid InstanceId: "${value}" is not a valid UUID`, 'INVALID_INSTANCE_ID');
    }
  }

  /**
   * Create a new InstanceId with a generated UUID v4.
   */
  static generate(): InstanceId {
    return new InstanceId(uuidv4());
  }

  /**
   * Create an InstanceId from an existing UUID string.
   * Throws if the string is not a valid UUID.
   */
  static fromString(id: string): InstanceId {
    return new InstanceId(id);
  }

  /**
   * Returns the underlying UUID string.
   */
  toString(): string {
    return this.value;
  }

  /**
   * Returns the underlying UUID string (alias for JSON serialization).
   */
  valueOf(): string {
    return this.value;
  }

  equals(other: InstanceId): boolean {
    return this.value === other.value;
  }
}
