/**
 * GetSummary Query
 *
 * Aggregated org-wide MQTT fleet summary derived from the latest
 * ClickHouse metric values (no fabrication — absent metrics stay 0).
 */

export class GetSummaryQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
