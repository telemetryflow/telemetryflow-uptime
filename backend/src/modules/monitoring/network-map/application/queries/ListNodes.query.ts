import { NodeType, NetworkNodeStatus } from "../../domain/aggregates/NetworkNode";

export class ListNodesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly type?: NodeType,
    public readonly status?: NetworkNodeStatus,
    public readonly cluster?: string,
    public readonly namespace?: string,
  ) {}
}
