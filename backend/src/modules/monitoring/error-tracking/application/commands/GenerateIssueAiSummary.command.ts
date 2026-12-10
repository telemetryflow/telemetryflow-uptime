/**
 * GenerateIssueAiSummaryCommand — spec §14.4 POST /errors/issues/{id}/ai-summary.
 * Forces (re)generation of the per-issue AI root-cause summary.
 */
export class GenerateIssueAiSummaryCommand {
  constructor(
    public readonly tenantId: string,
    public readonly issueId: string,
    public readonly actorId: string | null,
  ) {}
}
