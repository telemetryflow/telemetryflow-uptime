export class CreateNotificationChannelCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly type: string,
    public readonly config: Record<string, unknown>,
    public readonly enabled: boolean,
    public readonly createdBy: string,
  ) {}
}
