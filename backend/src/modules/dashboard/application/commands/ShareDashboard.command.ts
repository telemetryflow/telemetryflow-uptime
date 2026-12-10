export class ShareDashboardCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly makePublic: boolean,
  ) {}
}
