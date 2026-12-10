import { DomainEvent } from '@/shared/domain/base/DomainEvent';

/**
 * Published on EVERY agent heartbeat (not just status changes).
 * Carries the full metrics payload so downstream consumers (e.g. VM sync)
 * can process host-level data without re-fetching from the health repository.
 */
export class AgentHeartbeatReceivedEvent extends DomainEvent {
  constructor(
    public readonly agentId: string,
    public readonly metrics: Record<string, unknown>,
    public readonly status: string,
    public readonly organizationId: string,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
    public readonly labels?: Record<string, string>,
  ) {
    super();
  }
}
