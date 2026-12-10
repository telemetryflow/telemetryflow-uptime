export class ListNotificationChannelsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly enabled?: boolean,
    public readonly type?: string,
  ) {}
}
