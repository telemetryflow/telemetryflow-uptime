import { TenantContext } from "@/modules/query/domain/value-objects";
import { IssueState } from "../../infrastructure/persistence/entities";

/**
 * ListIssuesQuery — spec §11.1 GET /errors/issues.
 * Reads issue STATE from PostgreSQL and joins ClickHouse aggregates
 * (events/users/first/last seen) in the handler.
 */
export class ListIssuesQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly filters: {
      projectIds?: string[];
      state?: IssueState;
      level?: string;
      assigneeId?: string;
      query?: string;
      from?: string;
      to?: string;
      limit?: number;
      offset?: number;
    } = {},
  ) {}
}
