export class ListTsdbInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly limit?: number,
    public readonly status?: string,
    public readonly search?: string,
    public readonly sortBy?: string,
    public readonly sortOrder?: "ASC" | "DESC",
  ) {}
}
