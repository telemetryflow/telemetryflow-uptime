export class ListNotificationTemplatesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly category?: string,
    public readonly channel?: string,
    public readonly enabled?: boolean,
  ) {}
}
