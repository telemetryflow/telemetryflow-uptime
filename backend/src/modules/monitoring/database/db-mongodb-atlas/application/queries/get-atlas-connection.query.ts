/**
 * GetAtlasConnection Query
 *
 * Retrieves a single Atlas connection by ID, including its clusters.
 */

export class GetAtlasConnectionQuery {
  constructor(
    public readonly id: string,
    public readonly orgId: string,
  ) {}
}
