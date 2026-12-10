import { DomainEvent } from '@/shared/domain/base/DomainEvent';

export class AgentDeregisteredEvent extends DomainEvent {
  constructor(
    public readonly agentId: string,
    public readonly name: string,
    public readonly reason?: string,
  ) {
    super();
  }
}
