export class ListInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly status?: string,
    public readonly type?: string,
    public readonly search?: string,
    public readonly page?: number,
    public readonly pageSize?: number,
  ) {}
}
