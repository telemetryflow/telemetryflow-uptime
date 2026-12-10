/**
 * Raised when a tag's quality transitions to 'bad' (agent-reported bad quality
 * or an out-of-range value versus the tag's configured min/max). Consumed by the
 * alerting bridge to fire a WARNING alert.
 */
export class OtTagQualityBadEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly tagId: string,
    public readonly tagName: string,
    public readonly value: number,
    public readonly reason: string,
  ) {
    this.occurredAt = new Date();
  }
}
