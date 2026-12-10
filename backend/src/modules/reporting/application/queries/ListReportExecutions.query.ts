export class ListReportExecutionsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly pageSize?: number,
    public readonly status?: string,
    public readonly definitionId?: string,
  ) {}
}
