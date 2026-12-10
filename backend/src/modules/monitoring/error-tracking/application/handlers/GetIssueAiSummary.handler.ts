import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetIssueAiSummaryQuery } from "../queries/GetIssueAiSummary.query";
import { IssueAiSummaryService } from "../../differentiation/IssueAiSummaryService";

/**
 * GetIssueAiSummaryHandler — spec §14.4 GET /errors/issues/{id}/ai-summary.
 * Delegates to IssueAiSummaryService (cached read, generate-on-miss).
 */
@QueryHandler(GetIssueAiSummaryQuery)
export class GetIssueAiSummaryHandler
  implements IQueryHandler<GetIssueAiSummaryQuery>
{
  constructor(private readonly service: IssueAiSummaryService) {}

  async execute(query: GetIssueAiSummaryQuery) {
    const tenantId = query.tenantContext.organizationId;
    const result = await this.service.getOrGenerate(tenantId, query.issueId);
    return {
      data: {
        summary: result.summary,
        generated_at: result.generatedAt,
        cached: result.cached,
      },
    };
  }
}
