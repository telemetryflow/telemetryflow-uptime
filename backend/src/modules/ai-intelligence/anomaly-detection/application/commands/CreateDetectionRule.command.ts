export class CreateDetectionRuleCommand {
  constructor(
    readonly organizationId: string,
    readonly createdByUserId: string,
    readonly name: string,
    readonly metricName: string,
    readonly signalType: string,
    readonly detectionMethod: string,
    readonly lookbackWeeks: number,
    readonly temporalSegmentation: boolean,
    readonly warningSigma: number,
    readonly criticalSigma: number,
    readonly minDataPoints: number,
    readonly stddevFloor: number,
    readonly createAlertOnAnomaly: boolean,
    readonly workspaceId?: string,
    readonly notificationChannelIds?: string[],
  ) {}
}
