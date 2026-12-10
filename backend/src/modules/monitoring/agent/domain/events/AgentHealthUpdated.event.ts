import { DomainEvent } from '@/shared/domain/base/DomainEvent';

export class AgentHealthUpdatedEvent extends DomainEvent {
  constructor(
    public readonly agentId: string,
    public readonly previousStatus: string,
    public readonly newStatus: string,
    public readonly responseTimeMs?: number,
    public readonly errorMessage?: string,
  ) {
    super();
  }
}
