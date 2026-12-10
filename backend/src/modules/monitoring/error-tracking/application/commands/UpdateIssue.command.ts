import { IssueState } from "../../infrastructure/persistence/entities";

/**
 * UpdateIssueCommand — spec §11.1 PATCH /errors/issues/{id} (and bulk PATCH,
 * one command per id). Changes state, assignee, priority, ignore_until* and
 * resolved_in_release; writes PG state + an activity row + publishes the
 * relevant §7.3 domain events.
 */
export class UpdateIssueCommand {
  constructor(
    public readonly tenantId: string,
    public readonly issueId: string,
    public readonly actorId: string | null,
    public readonly changes: {
      state?: IssueState;
      assigneeId?: string | null;
      assigneeTeamId?: string | null;
      priority?: string;
      ignoreUntil?: string | null;
      ignoreUntilCount?: number | null;
      resolvedInRelease?: string | null;
    },
  ) {}
}
