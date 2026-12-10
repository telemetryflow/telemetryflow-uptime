/**
 * DetectionRule Aggregate Root
 * Core domain aggregate for anomaly detection rules
 */
import { AggregateRoot } from "@nestjs/cqrs";
import type { BaselineConfig } from "../value-objects/BaselineConfig";
import { AnomalyDetectedEvent } from "../events/AnomalyDetected.event";
import { BaselineComputedEvent } from "../events/BaselineComputed.event";

export type DetectionRuleState =
  | "initializing"
  | "active"
  | "baseline-stale"
  | "error";
export type BaselineStatus = "pending" | "computing" | "ready" | "stale";

export interface DetectionRuleProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  metricName: string;
  signalType: string;
  detectionMethod: string;
  baselineConfig: BaselineConfig;
  createAlertOnAnomaly: boolean;
  notificationChannelIds: string[];
  state: DetectionRuleState;
  baselineStatus: BaselineStatus;
  lastEvaluatedAt?: Date;
  lastErrorMessage?: string;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class DetectionRule extends AggregateRoot {
  private props: DetectionRuleProps;

  constructor(props: DetectionRuleProps) {
    super();
    this.props = props;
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
  get name(): string {
    return this.props.name;
  }
  get metricName(): string {
    return this.props.metricName;
  }
  get signalType(): string {
    return this.props.signalType;
  }
  get detectionMethod(): string {
    return this.props.detectionMethod;
  }
  get baselineConfig(): BaselineConfig {
    return this.props.baselineConfig;
  }
  get createAlertOnAnomaly(): boolean {
    return this.props.createAlertOnAnomaly;
  }
  get notificationChannelIds(): string[] {
    return this.props.notificationChannelIds ?? [];
  }
  get state(): DetectionRuleState {
    return this.props.state;
  }
  get baselineStatus(): BaselineStatus {
    return this.props.baselineStatus;
  }
  get lastEvaluatedAt(): Date | undefined {
    return this.props.lastEvaluatedAt;
  }
  get lastErrorMessage(): string | undefined {
    return this.props.lastErrorMessage;
  }
  get createdAt(): Date | undefined {
    return this.props.createdAt;
  }
  get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }
  get deletedAt(): Date | undefined {
    return this.props.deletedAt;
  }

  enable(): void {
    this.props.state = "active";
  }

  disable(): void {
    this.props.state = "baseline-stale";
  }

  updateBaseline(status: BaselineStatus): void {
    this.props.baselineStatus = status;
    if (status === "ready" && this.props.state === "initializing") {
      this.props.state = "active";
    }
    if (status === "ready") {
      this.apply(
        new BaselineComputedEvent(
          this.props.id,
          this.props.organizationId,
          this.props.metricName,
          168, // 7 days * 24 hours
          new Date(),
        ),
      );
    }
  }

  markEvaluated(): void {
    this.props.lastEvaluatedAt = new Date();
    this.props.lastErrorMessage = undefined;
  }

  markError(message: string): void {
    this.props.state = "error";
    this.props.lastErrorMessage = message;
  }

  update(
    changes: Partial<
      Pick<
        DetectionRuleProps,
        | "name"
        | "metricName"
        | "signalType"
        | "detectionMethod"
        | "baselineConfig"
        | "createAlertOnAnomaly"
        | "notificationChannelIds"
      >
    >,
  ): void {
    if (changes.name !== undefined) this.props.name = changes.name;
    if (changes.metricName !== undefined)
      this.props.metricName = changes.metricName;
    if (changes.signalType !== undefined)
      this.props.signalType = changes.signalType;
    if (changes.detectionMethod !== undefined)
      this.props.detectionMethod = changes.detectionMethod;
    if (changes.baselineConfig !== undefined)
      this.props.baselineConfig = changes.baselineConfig;
    if (changes.createAlertOnAnomaly !== undefined)
      this.props.createAlertOnAnomaly = changes.createAlertOnAnomaly;
    if (changes.notificationChannelIds !== undefined)
      this.props.notificationChannelIds = changes.notificationChannelIds;
    // When key fields change, mark baseline as stale
    if (changes.metricName || changes.baselineConfig) {
      this.props.baselineStatus = "stale";
      this.props.state = "baseline-stale";
    }
  }

  notifyAnomalyDetected(
    anomalyScore: number,
    severity: string,
    observedValue: number,
    expectedValue: number,
  ): void {
    this.apply(
      new AnomalyDetectedEvent(
        this.props.id,
        this.props.organizationId,
        this.props.metricName,
        this.props.signalType,
        anomalyScore,
        severity,
        observedValue,
        expectedValue,
        new Date(),
      ),
    );
  }

  toProps(): DetectionRuleProps {
    return { ...this.props };
  }
}
