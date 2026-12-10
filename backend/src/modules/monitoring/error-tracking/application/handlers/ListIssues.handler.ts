import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { ListIssuesQuery } from "../queries/ListIssues.query";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
  IssueAggregate,
} from "../../domain/repositories/IErrorEventReadRepository";

const DEFAULT_LIMIT = 50;
const DEFAULT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (spec §13 list SLO)

/**
 * ListIssuesHandler — spec §11.1 GET /errors/issues.
 * Reads issue STATE from PostgreSQL (the selective state filter is applied
 * there first, per §11.2), then joins ClickHouse aggregates for the matched
 * issues over the time window.
 */
@QueryHandler(ListIssuesQuery)
export class ListIssuesHandler implements IQueryHandler<ListIssuesQuery> {
  private readonly logger = new Logger(ListIssuesHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
    @Inject(ERROR_EVENT_READ_REPOSITORY)
    private readonly events: IErrorEventReadRepository,
  ) {}

  async execute(query: ListIssuesQuery) {
    const tenantId = query.tenantContext.organizationId;
    const limit = query.filters.limit ?? DEFAULT_LIMIT;
    const offset = query.filters.offset ?? 0;

    const issues = await this.issues.listIssues({
      tenantId,
      projectIds: query.filters.projectIds,
      state: query.filters.state,
      level: query.filters.level,
      assigneeId: query.filters.assigneeId,
      query: query.filters.query,
      limit,
      offset,
    });

    const to = query.filters.to ?? new Date().toISOString();
    const from =
      query.filters.from ??
      new Date(Date.now() - DEFAULT_WINDOW_MS).toISOString();

    let aggregatesByIssue = new Map<string, IssueAggregate>();
    if (issues.length > 0) {
      const aggregates = await this.events.getIssueAggregates({
        tenantId,
        projectIds: query.filters.projectIds,
        issueIds: issues.map((i) => i.id),
        from,
        to,
      });
      aggregatesByIssue = new Map(aggregates.map((a) => [a.issue_id, a]));
    }

    const data = issues.map((issue) => {
      const agg = aggregatesByIssue.get(issue.id);
      return {
        id: issue.id,
        short_id: issue.shortId,
        title: issue.title,
        culprit: issue.culprit,
        level: issue.level,
        state: issue.state,
        substatus: issue.substatus,
        assignee_id: issue.assigneeId,
        priority: issue.priority,
        first_release: issue.firstRelease,
        events: agg?.events ?? 0,
        users: agg?.users ?? 0,
        first_seen: agg?.first_seen ?? null,
        last_seen: agg?.last_seen ?? null,
      };
    });

    this.logger.debug(`ListIssues: ${data.length} issue(s) for tenant ${tenantId}`);
    return { data, meta: { limit, offset, from, to } };
  }
}
