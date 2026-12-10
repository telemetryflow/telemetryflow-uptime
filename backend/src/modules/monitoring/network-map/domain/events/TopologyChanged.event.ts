export type TopologyChangeType =
  | "node_added"
  | "node_removed"
  | "link_added"
  | "link_removed";

/**
 * Raised when L2/L3 discovery detects a change in the network topology graph
 * (a node or bi-temporal edge appearing/disappearing). Consumed by the alerting
 * bridge to fire an INFO alert so operators have an audit trail of fabric churn.
 */
export class TopologyChangedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly changeType: TopologyChangeType,
    public readonly entityId: string,
    public readonly description: string,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}
