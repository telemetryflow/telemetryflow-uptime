/**
 * ListAtlasConnections Query
 *
 * Lists all Atlas connections for an organization with pagination.
 */

export class ListAtlasConnectionsQuery {
  constructor(
    public readonly orgId: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
