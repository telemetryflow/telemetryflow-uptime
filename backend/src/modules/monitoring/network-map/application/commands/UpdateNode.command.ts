import { NodeType, NetworkNodeStatus } from "../../domain/aggregates/NetworkNode";

export class UpdateNodeCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly type?: NodeType,
    public readonly ipAddress?: string,
    public readonly hostname?: string,
    public readonly port?: number,
    public readonly namespace?: string,
    public readonly cluster?: string,
    public readonly region?: string,
    public readonly zone?: string,
    public readonly status?: NetworkNodeStatus,
    public readonly tags?: string[],
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
