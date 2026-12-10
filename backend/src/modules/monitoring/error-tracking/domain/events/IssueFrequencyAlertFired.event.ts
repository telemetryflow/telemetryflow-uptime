/**
 * IssueFrequencyAlertFired domain event (spec §14.2 — alert rule frequency).
 * NATS subject: errors.alert.frequency.{tenant}
 *
 * Emitted when an issue's event count in the rule window crosses the threshold.
 * The central alert scheduler consumes this to dispatch notifications (wiring is
 * a documented follow-up); this slice defines the event + the pure evaluator.
 */
export class IssueFrequencyAlertFiredEvent {
  static readonly subjectPrefix = "errors.alert.frequency";

  constructor(
    public readonly issueId: string,
    public readonly tenantId: string,
    public readonly value: number,
    public readonly threshold: number,
    public readonly windowMinutes: number,
  ) {}

  get subject(): string {
    return `${IssueFrequencyAlertFiredEvent.subjectPrefix}.${this.tenantId}`;
  }
}
