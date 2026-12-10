import { ValueObject } from "@/shared/domain/base/ValueObject";
import { DomainError } from "@/shared/errors";

/**
 * Agent Status Enum
 * Updated: TASK-02 - Added WARNING status for frontend alignment
 */
export enum AgentStatusEnum {
  HEALTHY = "healthy",
  UNHEALTHY = "unhealthy",
  UNKNOWN = "unknown",
  OFFLINE = "offline",
  DEGRADED = "degraded",
  WARNING = "warning", // Added for frontend consistency
}

export class AgentStatus extends ValueObject<AgentStatusEnum> {
  private constructor(value: AgentStatusEnum) {
    super(value);
  }

  static create(status: string): AgentStatus {
    const enumValue = Object.values(AgentStatusEnum).find((v) => v === status);
    if (!enumValue) {
      return new AgentStatus(AgentStatusEnum.UNKNOWN);
    }
    return new AgentStatus(enumValue);
  }

  static fromEnum(status: AgentStatusEnum): AgentStatus {
    return new AgentStatus(status);
  }

  static healthy(): AgentStatus {
    return new AgentStatus(AgentStatusEnum.HEALTHY);
  }

  static unhealthy(): AgentStatus {
    return new AgentStatus(AgentStatusEnum.UNHEALTHY);
  }

  static unknown(): AgentStatus {
    return new AgentStatus(AgentStatusEnum.UNKNOWN);
  }

  static offline(): AgentStatus {
    return new AgentStatus(AgentStatusEnum.OFFLINE);
  }

  static degraded(): AgentStatus {
    return new AgentStatus(AgentStatusEnum.DEGRADED);
  }

  static warning(): AgentStatus {
    return new AgentStatus(AgentStatusEnum.WARNING);
  }

  toString(): string {
    return this.props;
  }

  isHealthy(): boolean {
    return this.props === AgentStatusEnum.HEALTHY;
  }

  isAvailable(): boolean {
    return (
      this.props === AgentStatusEnum.HEALTHY ||
      this.props === AgentStatusEnum.DEGRADED ||
      this.props === AgentStatusEnum.WARNING
    );
  }

  isWarning(): boolean {
    return (
      this.props === AgentStatusEnum.DEGRADED ||
      this.props === AgentStatusEnum.WARNING
    );
  }

  protected validate(value: AgentStatusEnum): void {
    if (!value) {
      throw new DomainError("AgentStatus cannot be empty", "AGENT_STATUS_EMPTY");
    }
  }
}
