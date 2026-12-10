import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { GetIssueEventsQuery } from "../queries/GetIssueEvents.query";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
} from "../../domain/repositories/IErrorEventReadRepository";

/**
 * GetIssueEventsHandler — spec §11.1:
 * - GET /errors/issues/{id}/events          (list, cursor via limit/offset)
 * - GET /errors/issues/{id}/events/{eventId} (full event, when eventId is set)
 *
 * State ownership (PostgreSQL) is checked first so we never leak another
 * tenant's event rows, then the raw events are read from ClickHouse.
 */
@QueryHandler(GetIssueEventsQuery)
export class GetIssueEventsHandler
  implements IQueryHandler<GetIssueEventsQuery>
{
  private readonly logger = new Logger(GetIssueEventsHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
    @Inject(ERROR_EVENT_READ_REPOSITORY)
    private readonly events: IErrorEventReadRepository,
  ) {}

  async execute(query: GetIssueEventsQuery) {
    const tenantId = query.tenantContext.organizationId;

    const issue = await this.issues.findById(tenantId, query.issueId);
    if (!issue) {
      throw new NotFoundException("Issue not found");
    }

    if (query.eventId) {
      const event = await this.events.getEvent(
        tenantId,
        query.issueId,
        query.eventId,
      );
      if (!event) {
        throw new NotFoundException("Event not found");
      }
      return { data: event };
    }

    const rows = await this.events.listIssueEvents({
      tenantId,
      issueId: query.issueId,
      from: query.from,
      to: query.to,
      limit: query.limit,
      offset: query.offset,
    });

    return {
      data: rows,
      meta: { limit: query.limit, offset: query.offset },
    };
  }
}
