/**
 * DeploymentSucceeded domain event (guidelines §6, correlation).
 * NATS subject: deployments.succeeded.{tenant}
 *
 * Emitted when a deployment reaches `success`. Error Tracking subscribes to
 * stamp the matching release's `deployed_at`/environment and to attribute a
 * post-deploy regression to this deploy (feeds rankSuspectCommits, §14.4) via
 * the shared `service` + `version` join key. Carries `commitSha`/`commitRef`
 * for suspect-commit attribution.
 */
export class DeploymentSucceededEvent {
  static readonly subjectPrefix = "deployments.succeeded";

  constructor(
    public readonly tenantId: string,
    public readonly projectId: string,
    public readonly deploymentId: string,
    public readonly service: string,
    public readonly version: string,
    public readonly environment: string,
    public readonly commitSha: string | null,
    public readonly commitRef: string | null,
    /** ISO 8601 when the deploy finished (lead-time / marker basis). */
    public readonly finishedAt: string | null,
  ) {}

  get subject(): string {
    return `${DeploymentSucceededEvent.subjectPrefix}.${this.tenantId}`;
  }
}
