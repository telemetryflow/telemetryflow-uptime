/**
 * ErrorEventIngested domain event (spec §7.1).
 * NATS subject: errors.raw.{tenant}
 *
 * Emitted by the ingest pipeline once a native OTLP (or gateway) error event has
 * been grouped into an issue and written to ClickHouse. Downstream consumers
 * (alert evaluators, release-health, notifications) subscribe to this instead of
 * importing the ingest module directly (spec §7 event-driven boundary).
 */
export class ErrorEventIngestedEvent {
  static readonly subjectPrefix = "errors.raw";

  constructor(
    public readonly tenantId: string,
    public readonly projectId: string,
    public readonly issueId: string,
    public readonly eventId: string,
    public readonly fingerprint: string,
    public readonly level: string,
    public readonly release: string,
    public readonly source: string,
    /** true when this event created a brand-new issue (first sighting). */
    public readonly isNewIssue: boolean,
  ) {}

  get subject(): string {
    return `${ErrorEventIngestedEvent.subjectPrefix}.${this.tenantId}`;
  }
}
