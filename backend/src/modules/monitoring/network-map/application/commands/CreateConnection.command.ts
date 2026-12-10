import { ConnectionType } from "../../domain/aggregates/NetworkConnection";

export class CreateConnectionCommand {
  constructor(
    public readonly organizationId: string,
    public readonly sourceNodeId: string,
    public readonly targetNodeId: string,
    public readonly type: ConnectionType,
    public readonly sourcePort?: number,
    public readonly targetPort?: number,
    public readonly protocol?: string,
    public readonly bandwidth?: number,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
