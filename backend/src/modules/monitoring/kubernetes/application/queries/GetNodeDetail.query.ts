export class GetNodeDetailQuery {
  constructor(
    public readonly clusterId: string,
    public readonly nodeId: string,
    public readonly organizationId: string,
  ) {}
}
