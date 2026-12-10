import { AggregateRoot } from "@nestjs/cqrs";
import type { BudgetScope } from "../value-objects/BudgetScope";
import { BudgetThresholdCrossedEvent } from "../events/BudgetThresholdCrossed.event";
import type { BudgetStatusType } from "../value-objects/BudgetStatus";

export interface BudgetThreshold {
  level: string;
  percentage: number;
}

export interface CostBudgetProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  amount: number;
  currency: string;
  period: string;
  scope: BudgetScope;
  thresholds: BudgetThreshold[];
  status: BudgetStatusType;
  currentSpend: number;
  lastEvaluatedAt?: Date;
  isEnabled: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class CostBudget extends AggregateRoot {
  private props: CostBudgetProps;

  constructor(props: CostBudgetProps) {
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
  get amount(): number {
    return this.props.amount;
  }
  get currency(): string {
    return this.props.currency;
  }
  get period(): string {
    return this.props.period;
  }
  get scope(): BudgetScope {
    return this.props.scope;
  }
  get thresholds(): BudgetThreshold[] {
    return this.props.thresholds;
  }
  get status(): BudgetStatusType {
    return this.props.status;
  }
  get currentSpend(): number {
    return this.props.currentSpend;
  }
  get lastEvaluatedAt(): Date | undefined {
    return this.props.lastEvaluatedAt;
  }
  get isEnabled(): boolean {
    return this.props.isEnabled;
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

  evaluate(currentSpend: number): BudgetStatusType {
    this.props.currentSpend = currentSpend;
    this.props.lastEvaluatedAt = new Date();

    const percentage = (currentSpend / this.props.amount) * 100;
    const sorted = [...this.props.thresholds].sort(
      (a, b) => b.percentage - a.percentage,
    );

    let newStatus: BudgetStatusType = "ok";
    for (const threshold of sorted) {
      if (percentage >= threshold.percentage) {
        newStatus = threshold.level as BudgetStatusType;
        break;
      }
    }

    if (newStatus !== "ok" && newStatus !== this.props.status) {
      this.apply(
        new BudgetThresholdCrossedEvent(
          this.props.id,
          this.props.organizationId,
          this.props.name,
          currentSpend,
          this.props.amount,
          percentage,
          newStatus,
          this.props.period,
          new Date(),
        ),
      );
    }

    this.props.status = newStatus;
    return newStatus;
  }

  updateThresholds(thresholds: BudgetThreshold[]): void {
    this.props.thresholds = thresholds;
  }

  updateScope(scope: BudgetScope): void {
    this.props.scope = scope;
  }

  update(
    changes: Partial<
      Pick<
        CostBudgetProps,
        | "name"
        | "amount"
        | "currency"
        | "period"
        | "scope"
        | "thresholds"
        | "isEnabled"
      >
    >,
  ): void {
    if (changes.name !== undefined) this.props.name = changes.name;
    if (changes.amount !== undefined) this.props.amount = changes.amount;
    if (changes.currency !== undefined) this.props.currency = changes.currency;
    if (changes.period !== undefined) this.props.period = changes.period;
    if (changes.scope !== undefined) this.props.scope = changes.scope;
    if (changes.thresholds !== undefined)
      this.props.thresholds = changes.thresholds;
    if (changes.isEnabled !== undefined)
      this.props.isEnabled = changes.isEnabled;
  }

  toProps(): CostBudgetProps {
    return { ...this.props };
  }
}
