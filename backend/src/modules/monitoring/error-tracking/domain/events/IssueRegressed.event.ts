/**
 * IssueRegressed domain event (spec §7.3).
 * NATS subject: errors.issue.regressed.{tenant}
 *
 * Emitted by the processor when a resolved issue reappears in a release >= the
 * release it was resolved in. Phase 1 defines the event + its emission on the
 * user-driven state transitions; the processor-driven regression detector on
 * the ingest path is a later slice.
 */
export class IssueRegressedEvent {
  static readonly subjectPrefix = "errors.issue.regressed";

  constructor(
    public readonly issueId: string,
    public readonly tenantId: string,
    public readonly resolvedInRelease: string | null,
    public readonly regressedInRelease: string | null,
  ) {}

  get subject(): string {
    return `${IssueRegressedEvent.subjectPrefix}.${this.tenantId}`;
  }
}
