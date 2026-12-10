/**
 * ReleaseNewIssuesAlertFired domain event (spec §14.2 — alert rule
 * release.new_issues). NATS subject: errors.alert.release_new_issues.{tenant}
 *
 * Emitted when a release introduces at least N brand-new issues. Consumed by
 * the central alert scheduler (follow-up).
 */
export class ReleaseNewIssuesAlertFiredEvent {
  static readonly subjectPrefix = "errors.alert.release_new_issues";

  constructor(
    public readonly tenantId: string,
    public readonly release: string,
    public readonly value: number,
    public readonly threshold: number,
  ) {}

  get subject(): string {
    return `${ReleaseNewIssuesAlertFiredEvent.subjectPrefix}.${this.tenantId}`;
  }
}
