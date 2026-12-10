import { ValueObject } from '@/shared/domain/base/ValueObject';
import { DomainError } from '@/shared/errors';

export enum AgentTypeEnum {
  TFO_AGENT = 'tfo-agent',
  TFO_COLLECTOR = 'tfo-collector',
  OTEL_COLLECTOR = 'otel-collector',
  PROMETHEUS = 'prometheus',
  FLUENTBIT = 'fluentbit',
  TELEGRAF = 'telegraf',
  VECTOR = 'vector',
  DATADOG = 'datadog',
  CUSTOM = 'custom',
}

export class AgentType extends ValueObject<AgentTypeEnum> {
  private constructor(value: AgentTypeEnum) {
    super(value);
  }

  static create(type: string): AgentType {
    const enumValue = Object.values(AgentTypeEnum).find((v) => v === type);
    if (!enumValue) {
      throw new DomainError(
        `Invalid agent type: ${type}. Valid types: ${Object.values(AgentTypeEnum).join(', ')}`,
        'INVALID_AGENT_TYPE',
      );
    }
    return new AgentType(enumValue);
  }

  static fromEnum(type: AgentTypeEnum): AgentType {
    return new AgentType(type);
  }

  toString(): string {
    return this.props;
  }

  isOtelCollector(): boolean {
    return this.props === AgentTypeEnum.OTEL_COLLECTOR;
  }

  isPrometheus(): boolean {
    return this.props === AgentTypeEnum.PROMETHEUS;
  }

  protected validate(value: AgentTypeEnum): void {
    if (!value) {
      throw new DomainError('AgentType cannot be empty', 'AGENT_TYPE_EMPTY');
    }
  }
}
