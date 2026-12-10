export class DeleteNotificationChannelCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
