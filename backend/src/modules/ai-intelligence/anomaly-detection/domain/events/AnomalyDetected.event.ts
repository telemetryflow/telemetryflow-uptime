/**
 * AnomalyDetected Domain Event
 */
export class AnomalyDetectedEvent {
  constructor(
    readonly detectionRuleId: string,
    readonly organizationId: string,
    readonly metricName: string,
    readonly signalType: string,
    readonly anomalyScore: number,
    readonly severity: string,
    readonly observedValue: number,
    readonly expectedValue: number,
    readonly timestamp: Date,
  ) {}
}
