/**
 * IssueAssigned domain event (spec §7.3).
 * NATS subject: errors.issue.assigned.{tenant}
 */
export class IssueAssignedEvent {
  static readonly subjectPrefix = "errors.issue.assigned";

  constructor(
    public readonly issueId: string,
    public readonly tenantId: string,
    public readonly assigneeId: string | null,
    public readonly assigneeTeamId: string | null,
    public readonly actor: string | null,
  ) {}

  get subject(): string {
    return `${IssueAssignedEvent.subjectPrefix}.${this.tenantId}`;
  }
}
