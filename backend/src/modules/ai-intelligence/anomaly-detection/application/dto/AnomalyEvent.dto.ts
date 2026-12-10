export interface AnomalyEventDto {
  id: string;
  organizationId: string;
  detectionRuleId: string;
  metricName: string;
  signalType: string;
  observedValue: number;
  expectedValue: number;
  anomalyScore: number;
  zScore: number;
  sigmaLevel: number;
  severity: string;
  detectionMethod: string;
  labels: Record<string, string>;
  resourceAttributes: Record<string, string>;
  correlatedSignals: string[];
  llmAnalysis?: string;
  timestamp: Date;
}
