export class UpdateDetectionRuleCommand {
  constructor(
    readonly id: string,
    readonly organizationId: string,
    readonly name?: string,
    readonly metricName?: string,
    readonly signalType?: string,
    readonly detectionMethod?: string,
    readonly lookbackWeeks?: number,
    readonly temporalSegmentation?: boolean,
    readonly warningSigma?: number,
    readonly criticalSigma?: number,
    readonly minDataPoints?: number,
    readonly stddevFloor?: number,
    readonly createAlertOnAnomaly?: boolean,
    readonly notificationChannelIds?: string[],
  ) {}
}
