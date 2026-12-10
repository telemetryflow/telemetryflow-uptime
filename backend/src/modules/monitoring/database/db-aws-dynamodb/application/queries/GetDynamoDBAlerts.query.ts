export class GetDynamoDBAlertsQuery {
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
  ) {}
}
