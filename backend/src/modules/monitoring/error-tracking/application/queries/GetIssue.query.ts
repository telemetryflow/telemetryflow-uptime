import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * GetIssueQuery — spec §11.1 GET /errors/issues/{id}.
 * Issue detail = PostgreSQL state + ClickHouse aggregates over [from, to].
 */
export class GetIssueQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly issueId: string,
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
