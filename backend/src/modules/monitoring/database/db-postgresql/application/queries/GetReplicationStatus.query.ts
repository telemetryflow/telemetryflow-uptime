/**
 * GetReplicationStatus Query
 *
 * Retrieves the latest replication topology for a PostgreSQL instance,
 * including replication slot lag metrics.
 */

export class GetReplicationStatusQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
