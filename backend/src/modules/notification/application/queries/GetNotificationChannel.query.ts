export class GetNotificationChannelQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
