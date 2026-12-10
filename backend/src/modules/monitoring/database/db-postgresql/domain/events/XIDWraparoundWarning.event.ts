/**
 * XIDWraparoundWarningEvent
 *
 * Raised when a PostgreSQL instance's transaction ID age approaches
 * the wraparound danger threshold.
 */
export class XIDWraparoundWarningEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly xidAge: number,
    public readonly xidAgePct: number,
  ) {
    this.occurredAt = new Date();
  }
}
