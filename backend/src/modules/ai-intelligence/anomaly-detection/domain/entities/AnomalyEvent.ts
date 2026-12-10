/**
 * AnomalyEvent Domain Entity
 * Immutable entity representing a detected anomaly
 */
export interface AnomalyEventProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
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

export class AnomalyEvent {
  private constructor(private readonly props: AnomalyEventProps) {}

  static create(props: AnomalyEventProps): AnomalyEvent {
    return new AnomalyEvent({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get organizationId(): string {
    return this.props.organizationId;
  }
  get workspaceId(): string | undefined {
    return this.props.workspaceId;
  }
  get detectionRuleId(): string {
    return this.props.detectionRuleId;
  }
  get metricName(): string {
    return this.props.metricName;
  }
  get signalType(): string {
    return this.props.signalType;
  }
  get observedValue(): number {
    return this.props.observedValue;
  }
  get expectedValue(): number {
    return this.props.expectedValue;
  }
  get anomalyScore(): number {
    return this.props.anomalyScore;
  }
  get zScore(): number {
    return this.props.zScore;
  }
  get sigmaLevel(): number {
    return this.props.sigmaLevel;
  }
  get severity(): string {
    return this.props.severity;
  }
  get detectionMethod(): string {
    return this.props.detectionMethod;
  }
  get labels(): Record<string, string> {
    return this.props.labels;
  }
  get resourceAttributes(): Record<string, string> {
    return this.props.resourceAttributes;
  }
  get correlatedSignals(): string[] {
    return this.props.correlatedSignals;
  }
  get llmAnalysis(): string | undefined {
    return this.props.llmAnalysis;
  }
  get timestamp(): Date {
    return this.props.timestamp;
  }

  toPlainObject(): AnomalyEventProps {
    return { ...this.props };
  }
}
