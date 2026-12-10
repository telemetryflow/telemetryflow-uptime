export class ListReportDefinitionsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly pageSize?: number,
    public readonly type?: string,
    public readonly schedule?: string,
    public readonly enabled?: boolean,
    public readonly search?: string,
  ) {}
}
