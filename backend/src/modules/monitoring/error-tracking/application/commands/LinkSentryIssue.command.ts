/**
 * LinkSentryIssueCommand — spec §14.2 (linked issues OTLP ↔ Sentry).
 * Appends a Sentry external link to a resolved TFO issue and records an
 * activity row. Idempotent on (source, external id).
 */
export class LinkSentryIssueCommand {
  constructor(
    public readonly tenantId: string,
    public readonly issueId: string,
    public readonly sentryIssueId: string,
    public readonly sentryUrl: string,
  ) {}
}
