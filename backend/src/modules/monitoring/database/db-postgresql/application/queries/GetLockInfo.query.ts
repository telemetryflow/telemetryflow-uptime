/**
 * GetLockInfo Query
 *
 * Retrieves the latest lock snapshot for a PostgreSQL instance,
 * including blocking locks and lock wait chains.
 */

export class GetLockInfoQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
