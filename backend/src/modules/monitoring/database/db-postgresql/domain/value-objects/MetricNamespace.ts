import { DomainError } from '@/shared/errors';
/**
 * MetricNamespace Value Object
 *
 * Validates and encapsulates PostgreSQL metric namespace names.
 * All PostgreSQL metrics must start with 'db.postgresql.' prefix.
 */

export const PG_METRIC_PREFIX = 'db.postgresql.';

export class MetricNamespace {
  private constructor(private readonly name: string) {
    if (!name.startsWith(PG_METRIC_PREFIX)) {
      throw new DomainError(
        `Invalid metric namespace: "${name}" must start with "${PG_METRIC_PREFIX}"`,
        'INVALID_METRIC_NAMESPACE',
      );
    }
  }

  /**
   * Create a MetricNamespace from a validated string.
   */
  static fromString(name: string): MetricNamespace {
    return new MetricNamespace(name);
  }

  /**
   * Build a metric name by appending a sub-path.
   * e.g. namespace.join('connections.active') => 'db.postgresql.connections.active'
   */
  static join(...parts: string[]): MetricNamespace {
    return new MetricNamespace(PG_METRIC_PREFIX + parts.join('.'));
  }

  toString(): string {
    return this.name;
  }

  equals(other: MetricNamespace): boolean {
    return this.name === other.name;
  }
}
