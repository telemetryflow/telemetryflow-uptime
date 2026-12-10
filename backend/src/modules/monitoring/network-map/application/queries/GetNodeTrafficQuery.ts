export class GetNodeTrafficQuery {
  constructor(
    public readonly nodeId: string,
    public readonly organizationId: string,
    public readonly from?: Date,
    public readonly to?: Date,
  ) {}
}
