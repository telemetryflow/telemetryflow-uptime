import { DeploymentProvider, DeploymentStatusValue } from "../types";

/**
 * DeploymentRecorded domain event (guidelines §1/§2).
 * NATS subject: deployments.recorded.{tenant}
 *
 * Emitted when a deployment is first recorded (any initial status). Downstream
 * consumers (chart markers, release correlation, alerting) subscribe to this
 * instead of importing the module directly (event-driven boundary).
 */
export class DeploymentRecordedEvent {
  static readonly subjectPrefix = "deployments.recorded";

  constructor(
    public readonly tenantId: string,
    public readonly projectId: string,
    public readonly deploymentId: string,
    public readonly provider: DeploymentProvider,
    public readonly service: string,
    public readonly version: string,
    public readonly environment: string,
    public readonly status: DeploymentStatusValue,
  ) {}

  get subject(): string {
    return `${DeploymentRecordedEvent.subjectPrefix}.${this.tenantId}`;
  }
}
