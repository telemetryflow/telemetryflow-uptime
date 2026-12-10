import { ActionStatus } from "../value-objects/ActionStatus";
import { ActionType } from "../value-objects/ActionType";

export interface RemediationActionProps {
  id: string;
  planId: string;
  sequenceOrder: number;
  actionType: ActionType | string;
  title: string;
  description?: string;
  parameters?: Record<string, unknown>;
  status: ActionStatus | string;
  startedAt?: Date;
  completedAt?: Date;
  failureReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export class RemediationAction {
  private props: RemediationActionProps;

  constructor(props: RemediationActionProps) {
    this.props = props;
  }

  get id(): string { return this.props.id; }
  get planId(): string { return this.props.planId; }
  get sequenceOrder(): number { return this.props.sequenceOrder; }
  get actionType(): string { return this.props.actionType as string; }
  get title(): string { return this.props.title; }
  get description(): string | undefined { return this.props.description; }
  get parameters(): Record<string, unknown> | undefined { return this.props.parameters; }
  get status(): string { return this.props.status as string; }
  get startedAt(): Date | undefined { return this.props.startedAt; }
  get completedAt(): Date | undefined { return this.props.completedAt; }
  get failureReason(): string | undefined { return this.props.failureReason; }
  get createdAt(): Date | undefined { return this.props.createdAt; }
  get updatedAt(): Date | undefined { return this.props.updatedAt; }

  updateStatus(status: ActionStatus, failureReason?: string): void {
    this.props.status = status;
    if (status === ActionStatus.EXECUTING) this.props.startedAt = new Date();
    if (status === ActionStatus.COMPLETED) this.props.completedAt = new Date();
    if (status === ActionStatus.FAILED) {
      this.props.completedAt = new Date();
      this.props.failureReason = failureReason;
    }
  }

  toProps(): RemediationActionProps {
    return { ...this.props };
  }
}
