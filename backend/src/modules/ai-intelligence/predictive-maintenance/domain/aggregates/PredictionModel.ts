import { AggregateRoot } from "@nestjs/cqrs";
import type { ResourceType } from "../value-objects/ResourceType";
import type { Algorithm } from "../value-objects/Algorithm";
import type { PredictionHorizon } from "../value-objects/PredictionHorizon";
import { HighRiskPredictedEvent } from "../events/HighRiskPredicted.event";
import { PredictionEvaluatedEvent } from "../events/PredictionEvaluated.event";

export type PredictionModelState = "initializing" | "active" | "error";

export interface HoltWintersConfig {
  alpha: number;
  beta: number;
  gamma: number;
}

export interface PredictionModelProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  description?: string;
  resourceType: ResourceType;
  algorithm: Algorithm;
  horizons: PredictionHorizon[];
  lookbackMultiplier: number;
  alertThreshold: number;
  holtWintersConfig: HoltWintersConfig;
  notificationChannelIds: string[];
  isEnabled: boolean;
  state: PredictionModelState;
  lastEvaluatedAt?: Date;
  errorMessage?: string;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class PredictionModel extends AggregateRoot {
  private props: PredictionModelProps;

  constructor(props: PredictionModelProps) {
    super();
    this.props = props;
  }

  get id(): string { return this.props.id; }
  get organizationId(): string { return this.props.organizationId; }
  get workspaceId(): string | undefined { return this.props.workspaceId; }
  get name(): string { return this.props.name; }
  get description(): string | undefined { return this.props.description; }
  get resourceType(): ResourceType { return this.props.resourceType; }
  get algorithm(): Algorithm { return this.props.algorithm; }
  get horizons(): PredictionHorizon[] { return this.props.horizons; }
  get lookbackMultiplier(): number { return this.props.lookbackMultiplier; }
  get alertThreshold(): number { return this.props.alertThreshold; }
  get holtWintersConfig(): HoltWintersConfig { return this.props.holtWintersConfig; }
  get notificationChannelIds(): string[] { return this.props.notificationChannelIds ?? []; }
  get isEnabled(): boolean { return this.props.isEnabled; }
  get state(): PredictionModelState { return this.props.state; }
  get lastEvaluatedAt(): Date | undefined { return this.props.lastEvaluatedAt; }
  get errorMessage(): string | undefined { return this.props.errorMessage; }
  get createdAt(): Date | undefined { return this.props.createdAt; }
  get updatedAt(): Date | undefined { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  enable(): void {
    this.props.isEnabled = true;
    this.props.state = "active";
  }

  disable(): void {
    this.props.isEnabled = false;
  }

  markEvaluated(): void {
    this.props.lastEvaluatedAt = new Date();
    this.props.errorMessage = undefined;
    if (this.props.state === "initializing") {
      this.props.state = "active";
    }
    this.apply(new PredictionEvaluatedEvent(
      this.props.id,
      this.props.organizationId,
      this.props.resourceType,
      new Date(),
    ));
  }

  markError(message: string): void {
    this.props.state = "error";
    this.props.errorMessage = message;
  }

  notifyHighRisk(
    resourceIdentifier: string,
    horizon: string,
    failureProbability: number,
    healthScore: number,
    healthStatus: string,
    timeToFailureSeconds: number | null,
  ): void {
    this.apply(new HighRiskPredictedEvent(
      this.props.id,
      this.props.organizationId,
      this.props.resourceType,
      resourceIdentifier,
      horizon,
      failureProbability,
      healthScore,
      healthStatus,
      timeToFailureSeconds,
      this.props.alertThreshold,
      this.props.notificationChannelIds,
      new Date(),
    ));
  }

  update(changes: Partial<Pick<PredictionModelProps,
    | 'name' | 'description' | 'resourceType' | 'algorithm'
    | 'horizons' | 'lookbackMultiplier' | 'alertThreshold'
    | 'holtWintersConfig' | 'notificationChannelIds'
  >>): void {
    Object.assign(this.props, Object.fromEntries(
      Object.entries(changes).filter(([, v]) => v !== undefined),
    ));
  }

  toProps(): PredictionModelProps {
    return { ...this.props };
  }
}
