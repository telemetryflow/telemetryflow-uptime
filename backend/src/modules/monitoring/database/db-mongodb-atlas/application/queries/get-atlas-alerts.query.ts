/**
 * GetAtlasAlerts Query
 *
 * Retrieves alerts from the MongoDB Atlas Admin API for a given connection.
 * Alerts are fetched directly from Atlas (not stored locally).
 */

export class GetAtlasAlertsQuery {
  constructor(
    public readonly connectionId: string,
    public readonly orgId: string,
    public readonly status?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
