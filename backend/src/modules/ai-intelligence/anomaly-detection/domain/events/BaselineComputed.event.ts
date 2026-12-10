/**
 * BaselineComputed Domain Event
 */
export class BaselineComputedEvent {
  constructor(
    readonly detectionRuleId: string,
    readonly organizationId: string,
    readonly metricName: string,
    readonly segmentCount: number,
    readonly computedAt: Date,
  ) {}
}
