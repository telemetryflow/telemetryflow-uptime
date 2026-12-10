/**
 * ListInstances Query
 *
 * Retrieves a paginated list of PostgreSQL database instances for an organization.
 * Supports filtering by status, provider, and full-text search on name/displayName.
 */

export class ListInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page: number,
    public readonly pageSize: number,
    public readonly status?: string,
    public readonly provider?: string,
    public readonly search?: string,
  ) {}
}
