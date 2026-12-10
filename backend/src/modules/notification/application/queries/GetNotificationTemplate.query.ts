export class GetNotificationTemplateQuery {
  constructor(
    public readonly idOrKey: string,
    public readonly organizationId: string,
  ) {}
}
