export class GetNodeConnectionsQuery {
  constructor(
    public readonly nodeId: string,
    public readonly organizationId: string,
  ) {}
}
