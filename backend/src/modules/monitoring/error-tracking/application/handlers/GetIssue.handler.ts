import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { GetIssueQuery } from "../queries/GetIssue.query";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
} from "../../domain/repositories/IErrorEventReadRepository";

const DEFAULT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * GetIssueHandler — spec §11.1 GET /errors/issues/{id}.
 * Issue detail = PostgreSQL state + ClickHouse aggregates over [from, to].
 */
@QueryHandler(GetIssueQuery)
export class GetIssueHandler implements IQueryHandler<GetIssueQuery> {
  private readonly logger = new Logger(GetIssueHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
    @Inject(ERROR_EVENT_READ_REPOSITORY)
    private readonly events: IErrorEventReadRepository,
  ) {}

  async execute(query: GetIssueQuery) {
    const tenantId = query.tenantContext.organizationId;
    const issue = await this.issues.findById(tenantId, query.issueId);
    if (!issue) {
      throw new NotFoundException("Issue not found");
    }

    const to = query.to ?? new Date().toISOString();
    const from = query.from ?? new Date(Date.now() - DEFAULT_WINDOW_MS).toISOString();

    const aggregates = await this.events.getIssueAggregates({
      tenantId,
      issueIds: [issue.id],
      from,
      to,
    });
    const agg = aggregates[0];

    return {
      id: issue.id,
      short_id: issue.shortId,
      title: issue.title,
      culprit: issue.culprit,
      level: issue.level,
      state: issue.state,
      substatus: issue.substatus,
      assignee_id: issue.assigneeId,
      assignee_team_id: issue.assigneeTeamId,
      priority: issue.priority,
      resolved_in_release: issue.resolvedInRelease,
      resolved_at: issue.resolvedAt,
      ignore_until: issue.ignoreUntil,
      first_release: issue.firstRelease,
      external_links: issue.externalLinks,
      ai_summary: issue.aiSummary,
      created_at: issue.createdAt,
      updated_at: issue.updatedAt,
      aggregates: {
        events: agg?.events ?? 0,
        users: agg?.users ?? 0,
        first_seen: agg?.first_seen ?? null,
        last_seen: agg?.last_seen ?? null,
        from,
        to,
      },
    };
  }
}
