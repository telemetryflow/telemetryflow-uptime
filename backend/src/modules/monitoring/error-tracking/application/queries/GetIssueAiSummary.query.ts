import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * GetIssueAiSummaryQuery — spec §14.4 GET /errors/issues/{id}/ai-summary.
 * Returns the cached per-issue AI root-cause summary, generating one on first
 * access.
 */
export class GetIssueAiSummaryQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly issueId: string,
  ) {}
}
