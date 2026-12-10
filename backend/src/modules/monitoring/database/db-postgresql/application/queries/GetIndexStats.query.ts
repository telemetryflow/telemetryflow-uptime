/**
 * GetIndexStats Query
 *
 * Retrieves index usage statistics derived from seq_scan vs idx_scan.
 * Supports filtering to show only unused indexes or indexes above a bloat threshold.
 */

export class GetIndexStatsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly sortBy: string,
    public readonly unusedOnly?: boolean,
    public readonly bloatMin?: number,
  ) {}
}
