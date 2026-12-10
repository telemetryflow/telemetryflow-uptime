export interface DetectionRuleDto {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  metricName: string;
  signalType: string;
  detectionMethod: string;
  lookbackWeeks: number;
  temporalSegmentation: boolean;
  warningSigma: number;
  criticalSigma: number;
  minDataPoints: number;
  stddevFloor: number;
  createAlertOnAnomaly: boolean;
  state: string;
  baselineStatus: string;
  lastEvaluatedAt?: Date;
  lastErrorMessage?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
