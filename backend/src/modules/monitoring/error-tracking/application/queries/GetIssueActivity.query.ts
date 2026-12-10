import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * GetIssueActivityQuery — spec §11.1 GET /errors/issues/{id}/activity.
 */
export class GetIssueActivityQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly issueId: string,
    public readonly limit = 100,
  ) {}
}
