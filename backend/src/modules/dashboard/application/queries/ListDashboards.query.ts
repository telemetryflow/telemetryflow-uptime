export class ListDashboardsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page: number = 1,
    public readonly pageSize: number = 20,
    public readonly tags?: string[],
    public readonly isPublic?: boolean,
    public readonly isFavorite?: boolean,
    public readonly search?: string,
    public readonly createdBy?: string,
  ) {}
}
