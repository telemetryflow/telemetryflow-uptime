import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../domain/repositories/IErrorIssueRepository";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
} from "../domain/repositories/IErrorEventReadRepository";
import { AI_SUMMARY_PORT, IAiSummaryPort } from "./IAiSummaryPort";
import { buildRcaPrompt } from "./rcaPrompt";

export interface IssueAiSummaryResult {
  summary: string;
  generatedAt: string | null;
  cached: boolean;
}

function toIso(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && value) return value;
  return null;
}

/**
 * IssueAiSummaryService (spec §14.4, Phase 4 foundation).
 *
 * Returns the cached per-issue AI root-cause summary (error_issues.ai_summary),
 * or generates one: loads the issue + its latest event, builds an RCA prompt,
 * calls the AI port, persists and returns it. All collaborators are injected as
 * interfaces so this is unit-testable with fakes. Frame-level enrichment and a
 * real LLM provider are follow-ups.
 */
@Injectable()
export class IssueAiSummaryService {
  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
    @Inject(ERROR_EVENT_READ_REPOSITORY)
    private readonly events: IErrorEventReadRepository,
    @Inject(AI_SUMMARY_PORT)
    private readonly ai: IAiSummaryPort,
  ) {}

  async getOrGenerate(
    tenantId: string,
    issueId: string,
    opts: { regenerate?: boolean } = {},
  ): Promise<IssueAiSummaryResult> {
    const issue = await this.issues.findById(tenantId, issueId);
    if (!issue) throw new NotFoundException("Issue not found");

    if (issue.aiSummary && !opts.regenerate) {
      return {
        summary: issue.aiSummary,
        generatedAt: toIso((issue as { updatedAt?: unknown }).updatedAt),
        cached: true,
      };
    }

    const rows = await this.events.listIssueEvents({
      tenantId,
      issueId,
      limit: 1,
      offset: 0,
    });
    const row = rows[0];

    const prompt = buildRcaPrompt({
      issue: {
        shortId: issue.shortId,
        title: issue.title,
        culprit: issue.culprit,
        level: issue.level,
      },
      event: row
        ? {
            exceptionType: row.exception_type,
            exceptionMessage: row.exception_message,
            handled: row.handled,
            release: row.release,
            traceId: row.trace_id,
            host: row.host,
          }
        : null,
    });

    const summary = await this.ai.complete(prompt, { tenantId });
    await this.issues.applyStatePatch(tenantId, issueId, { aiSummary: summary });

    return { summary, generatedAt: new Date().toISOString(), cached: false };
  }
}
