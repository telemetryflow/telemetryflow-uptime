import { NodeType, NetworkNodeStatus } from "../aggregates/NetworkNode";

export class NodeCreatedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly nodeId: string,
    public readonly organizationId: string,
    public readonly name: string,
    public readonly type: NodeType,
    public readonly status: NetworkNodeStatus,
    public readonly ipAddress?: string,
    public readonly hostname?: string,
    public readonly region?: string,
  ) {
    this.occurredAt = new Date();
  }
}
