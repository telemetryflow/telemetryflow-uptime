/**
 * GetQueryExplain Query
 *
 * Retrieves the stored EXPLAIN plan for a specific query identified by queryid.
 * Returns the stored plan or a 404 if no plan is available.
 */

export class GetQueryExplainQuery {
  constructor(
    public readonly instanceId: string,
    public readonly queryid: number,
    public readonly organizationId: string,
  ) {}
}
