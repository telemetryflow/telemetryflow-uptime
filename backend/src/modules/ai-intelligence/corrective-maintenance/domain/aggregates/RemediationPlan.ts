import { AggregateRoot } from "@nestjs/cqrs";
import { PlanStatus } from "../value-objects/PlanStatus";
import { RiskLevel } from "../value-objects/RiskLevel";
import { TriggerType } from "../value-objects/TriggerType";
import { RemediationAction } from "../entities/RemediationAction";
import { RemediationPlanCreatedEvent } from "../events/RemediationPlanCreated.event";
import { RemediationPlanApprovedEvent } from "../events/RemediationPlanApproved.event";
import { RemediationPlanRejectedEvent } from "../events/RemediationPlanRejected.event";
import { RemediationPlanCompletedEvent } from "../events/RemediationPlanCompleted.event";
import { RemediationPlanFailedEvent } from "../events/RemediationPlanFailed.event";

export class InvalidStateTransitionError extends Error {
  constructor(from: string, to: string) {
    super(`Cannot transition remediation plan from '${from}' to '${to}'`);
    this.name = "InvalidStateTransitionError";
  }
}

export interface RemediationPlanProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
  triggerType: TriggerType | string;
  triggerSourceId?: string;
  triggerContext?: Record<string, unknown>;
  title: string;
  description?: string;
  rootCauseHypothesis?: string;
  riskLevel: RiskLevel | string;
  status: PlanStatus | string;
  llmProviderId?: string;
  llmModel?: string;
  llmTokensUsed?: number;
  llmLatencyMs?: number;
  approvedBy?: string;
  approvedAt?: Date;
  rejectedBy?: string;
  rejectedAt?: Date;
  completedAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  notifyOnCreate?: boolean;
  actions?: RemediationAction[];
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class RemediationPlan extends AggregateRoot {
  private props: RemediationPlanProps;

  constructor(props: RemediationPlanProps) {
    super();
    this.props = props;
  }

  get id(): string { return this.props.id; }
  get organizationId(): string { return this.props.organizationId; }
  get workspaceId(): string | undefined { return this.props.workspaceId; }
  get triggerType(): string { return this.props.triggerType as string; }
  get triggerSourceId(): string | undefined { return this.props.triggerSourceId; }
  get triggerContext(): Record<string, unknown> | undefined { return this.props.triggerContext; }
  get title(): string { return this.props.title; }
  get description(): string | undefined { return this.props.description; }
  get rootCauseHypothesis(): string | undefined { return this.props.rootCauseHypothesis; }
  get riskLevel(): string { return this.props.riskLevel as string; }
  get status(): string { return this.props.status as string; }
  get llmProviderId(): string | undefined { return this.props.llmProviderId; }
  get llmModel(): string | undefined { return this.props.llmModel; }
  get llmTokensUsed(): number | undefined { return this.props.llmTokensUsed; }
  get llmLatencyMs(): number | undefined { return this.props.llmLatencyMs; }
  get approvedBy(): string | undefined { return this.props.approvedBy; }
  get approvedAt(): Date | undefined { return this.props.approvedAt; }
  get rejectedBy(): string | undefined { return this.props.rejectedBy; }
  get rejectedAt(): Date | undefined { return this.props.rejectedAt; }
  get completedAt(): Date | undefined { return this.props.completedAt; }
  get failedAt(): Date | undefined { return this.props.failedAt; }
  get failureReason(): string | undefined { return this.props.failureReason; }
  get notifyOnCreate(): boolean { return this.props.notifyOnCreate ?? true; }
  get actions(): RemediationAction[] { return this.props.actions ?? []; }
  get createdAt(): Date | undefined { return this.props.createdAt; }
  get updatedAt(): Date | undefined { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  notifyCreated(): void {
    this.apply(new RemediationPlanCreatedEvent(
      this.props.id,
      this.props.organizationId,
      this.props.triggerType as string,
      this.props.title,
    ));
  }

  approve(userId: string): void {
    if (this.props.status !== PlanStatus.PROPOSED) {
      throw new InvalidStateTransitionError(this.props.status as string, PlanStatus.APPROVED);
    }
    this.props.status = PlanStatus.APPROVED;
    this.props.approvedBy = userId;
    this.props.approvedAt = new Date();
    this.apply(new RemediationPlanApprovedEvent(this.props.id, this.props.organizationId, userId));
  }

  reject(userId: string, comment?: string): void {
    if (this.props.status !== PlanStatus.PROPOSED) {
      throw new InvalidStateTransitionError(this.props.status as string, PlanStatus.REJECTED);
    }
    this.props.status = PlanStatus.REJECTED;
    this.props.rejectedBy = userId;
    this.props.rejectedAt = new Date();
    this.apply(new RemediationPlanRejectedEvent(this.props.id, this.props.organizationId, userId, comment));
  }

  execute(): void {
    if (this.props.status !== PlanStatus.APPROVED) {
      throw new InvalidStateTransitionError(this.props.status as string, PlanStatus.EXECUTING);
    }
    this.props.status = PlanStatus.EXECUTING;
  }

  complete(): void {
    if (this.props.status !== PlanStatus.EXECUTING) {
      throw new InvalidStateTransitionError(this.props.status as string, PlanStatus.COMPLETED);
    }
    this.props.status = PlanStatus.COMPLETED;
    this.props.completedAt = new Date();
    this.apply(new RemediationPlanCompletedEvent(
      this.props.id,
      this.props.organizationId,
      this.props.actions?.length ?? 0,
    ));
  }

  fail(reason: string): void {
    if (this.props.status !== PlanStatus.EXECUTING) {
      throw new InvalidStateTransitionError(this.props.status as string, PlanStatus.FAILED);
    }
    this.props.status = PlanStatus.FAILED;
    this.props.failedAt = new Date();
    this.props.failureReason = reason;
    this.apply(new RemediationPlanFailedEvent(this.props.id, this.props.organizationId, reason));
  }

  toProps(): RemediationPlanProps {
    return { ...this.props };
  }
}
