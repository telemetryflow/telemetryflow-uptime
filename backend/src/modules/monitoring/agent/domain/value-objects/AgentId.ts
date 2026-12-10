import { ValueObject } from '@/shared/domain/base/ValueObject';
import { v4 as uuidv4 } from 'uuid';
import { DomainError } from '@/shared/errors';

export class AgentId extends ValueObject<string> {
  private constructor(value: string) {
    super(value);
  }

  static generate(): AgentId {
    return new AgentId(uuidv4());
  }

  static fromString(id: string): AgentId {
    if (!id || typeof id !== 'string') {
      throw new DomainError('AgentId must be a valid string', 'INVALID_AGENT_ID');
    }
    return new AgentId(id);
  }

  toString(): string {
    return this.props;
  }

  protected validate(value: string): void {
    if (!value) {
      throw new DomainError('AgentId cannot be empty', 'AGENT_ID_EMPTY');
    }
  }
}
