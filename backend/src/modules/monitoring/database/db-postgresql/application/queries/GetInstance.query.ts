/**
 * GetInstance Query
 *
 * Retrieves a single PostgreSQL database instance by ID within an organization.
 * Returns the instance along with a latest metric summary.
 */

export class GetInstanceQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
