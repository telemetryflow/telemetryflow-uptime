import { DeploymentStatusValue } from "../types";

/**
 * DeploymentFailed domain event (guidelines §7, DORA/alerting).
 * NATS subject: deployments.failed.{tenant}
 *
 * Emitted when a deployment reaches a failure outcome (`failed` or
 * `rolled_back`). Alerting subscribes for the `deployment.failed` /
 * `deployment.regression` rule types and change-failure-rate / MTTR windows.
 */
export class DeploymentFailedEvent {
  static readonly subjectPrefix = "deployments.failed";

  constructor(
    public readonly tenantId: string,
    public readonly projectId: string,
    public readonly deploymentId: string,
    public readonly service: string,
    public readonly version: string,
    public readonly environment: string,
    /** The failure outcome: `failed` or `rolled_back`. */
    public readonly status: DeploymentStatusValue,
    public readonly finishedAt: string | null,
  ) {}

  get subject(): string {
    return `${DeploymentFailedEvent.subjectPrefix}.${this.tenantId}`;
  }
}
