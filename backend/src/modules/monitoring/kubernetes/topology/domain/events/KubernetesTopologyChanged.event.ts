/**
 * Raised when a new Kubernetes topology snapshot is ingested for a cluster.
 * A downstream alerting/notification bridge (later wave) can consume this to
 * detect drift (new unprotected exposures, removed policies, health regressions).
 *
 * Emission is effectively debounced by the agent's snapshot cadence — one event
 * per successfully persisted snapshot.
 */
export class KubernetesTopologyChangedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly snapshotId: string,
    public readonly nodeCount: number,
    public readonly edgeCount: number,
    public readonly viewMode: string,
    public readonly tenantId?: string,
  ) {
    this.occurredAt = new Date();
  }
}
