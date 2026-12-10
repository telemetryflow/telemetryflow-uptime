/**
 * IssueUsersAlertFired domain event (spec §14.2 — alert rule users).
 * NATS subject: errors.alert.users.{tenant}
 *
 * Emitted when an issue's distinct affected-user count in the rule window
 * crosses the threshold. Consumed by the central alert scheduler (follow-up).
 */
export class IssueUsersAlertFiredEvent {
  static readonly subjectPrefix = "errors.alert.users";

  constructor(
    public readonly issueId: string,
    public readonly tenantId: string,
    public readonly value: number,
    public readonly threshold: number,
    public readonly windowMinutes: number,
  ) {}

  get subject(): string {
    return `${IssueUsersAlertFiredEvent.subjectPrefix}.${this.tenantId}`;
  }
}
