/**
 * InstanceStatus Value Object
 *
 * Represents the operational health of a PostgreSQL database instance.
 */

export enum InstanceStatusEnum {
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  UNREACHABLE = 'unreachable',
  UNKNOWN = 'unknown',
}

export class InstanceStatus {
  private constructor(private readonly status: InstanceStatusEnum) {}

  static get HEALTHY(): InstanceStatus {
    return new InstanceStatus(InstanceStatusEnum.HEALTHY);
  }
  static get DEGRADED(): InstanceStatus {
    return new InstanceStatus(InstanceStatusEnum.DEGRADED);
  }
  static get UNREACHABLE(): InstanceStatus {
    return new InstanceStatus(InstanceStatusEnum.UNREACHABLE);
  }
  static get UNKNOWN(): InstanceStatus {
    return new InstanceStatus(InstanceStatusEnum.UNKNOWN);
  }

  static fromString(status: string): InstanceStatus {
    switch (status) {
      case InstanceStatusEnum.HEALTHY:
      case 'online':
        return InstanceStatus.HEALTHY;
      case InstanceStatusEnum.DEGRADED:
      case 'warning':
        return InstanceStatus.DEGRADED;
      case InstanceStatusEnum.UNREACHABLE:
      case 'offline':
        return InstanceStatus.UNREACHABLE;
      case InstanceStatusEnum.UNKNOWN:
      default:
        return InstanceStatus.UNKNOWN;
    }
  }

  /**
   * Whether the instance is operational (healthy or degraded).
   * Unreachable/unknown instances cannot serve traffic.
   */
  isOperational(): boolean {
    return (
      this.status === InstanceStatusEnum.HEALTHY ||
      this.status === InstanceStatusEnum.DEGRADED
    );
  }

  /**
   * Numeric severity level: lower is healthier.
   *  0 = healthy, 1 = degraded, 2 = unreachable, 3 = unknown
   */
  severityLevel(): number {
    switch (this.status) {
      case InstanceStatusEnum.HEALTHY:
        return 0;
      case InstanceStatusEnum.DEGRADED:
        return 1;
      case InstanceStatusEnum.UNREACHABLE:
        return 2;
      case InstanceStatusEnum.UNKNOWN:
        return 3;
    }
  }

  equals(other: InstanceStatus): boolean {
    return this.status === other.status;
  }

  toString(): string {
    return this.status;
  }

  valueOf(): InstanceStatusEnum {
    return this.status;
  }
}
