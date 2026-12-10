import { DomainEvent } from '@/shared/domain/base/DomainEvent';

export class AgentRegisteredEvent extends DomainEvent {
  constructor(
    public readonly agentId: string,
    public readonly name: string,
    public readonly type: string,
    public readonly host: string,
    public readonly organizationId: string,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
  ) {
    super();
  }
}
