import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetIssueActivityQuery } from "../queries/GetIssueActivity.query";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";

/**
 * GetIssueActivityHandler — spec §11.1 GET /errors/issues/{id}/activity.
 */
@QueryHandler(GetIssueActivityQuery)
export class GetIssueActivityHandler
  implements IQueryHandler<GetIssueActivityQuery>
{
  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
  ) {}

  async execute(query: GetIssueActivityQuery) {
    const tenantId = query.tenantContext.organizationId;
    const issue = await this.issues.findById(tenantId, query.issueId);
    if (!issue) {
      throw new NotFoundException("Issue not found");
    }
    const data = await this.issues.listActivity(query.issueId, query.limit);
    return { data };
  }
}
