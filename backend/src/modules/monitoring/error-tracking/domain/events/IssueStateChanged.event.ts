/**
 * IssueStateChanged domain event (spec §7.3).
 * NATS subject: errors.issue.state.{tenant}
 */
export class IssueStateChangedEvent {
  static readonly subjectPrefix = "errors.issue.state";

  constructor(
    public readonly issueId: string,
    public readonly tenantId: string,
    public readonly from: string,
    public readonly to: string,
    public readonly actor: string | null,
  ) {}

  get subject(): string {
    return `${IssueStateChangedEvent.subjectPrefix}.${this.tenantId}`;
  }
}
