/**
 * Raised when the active traffic source for a cluster changes (e.g. the agent
 * switches from Caretta to Hubble, or a source becomes available/unavailable).
 * A downstream bridge (later wave) can consume this to surface source drift or
 * re-evaluate L7 visibility capabilities.
 */
export class TrafficSourceChangedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly previousActive: string,
    public readonly currentActive: string,
    public readonly tenantId?: string,
  ) {
    this.occurredAt = new Date();
  }
}
