import { ConnectionType } from "../aggregates/NetworkConnection";

export class ConnectionCreatedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly connectionId: string,
    public readonly organizationId: string,
    public readonly sourceNodeId: string,
    public readonly targetNodeId: string,
    public readonly type: ConnectionType,
    public readonly protocol?: string,
  ) {
    this.occurredAt = new Date();
  }
}
