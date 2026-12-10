export class GetGroupSlaQuery {
  constructor(
    public readonly organizationId: string,
    public readonly groupId: string,
    public readonly from: string,
    public readonly to: string,
    public readonly slaTarget: number,
  ) {}
}
