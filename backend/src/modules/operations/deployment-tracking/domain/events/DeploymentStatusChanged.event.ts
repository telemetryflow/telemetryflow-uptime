import { DeploymentStatusValue } from "../types";

/**
 * DeploymentStatusChanged domain event (guidelines §2).
 * NATS subject: deployments.status.{tenant}
 *
 * Emitted on every legal status transition of an existing deployment. Carries
 * both the previous and new status so consumers can detect rollbacks/recoveries
 * without re-reading state.
 */
export class DeploymentStatusChangedEvent {
  static readonly subjectPrefix = "deployments.status";

  constructor(
    public readonly tenantId: string,
    public readonly projectId: string,
    public readonly deploymentId: string,
    public readonly service: string,
    public readonly version: string,
    public readonly previousStatus: DeploymentStatusValue,
    public readonly status: DeploymentStatusValue,
  ) {}

  get subject(): string {
    return `${DeploymentStatusChangedEvent.subjectPrefix}.${this.tenantId}`;
  }
}
