export enum AlertRuleState {
  OK = 'OK',
  FIRING = 'FIRING',
  RESOLVED = 'RESOLVED',
}

export enum AlertRuleType {
  THROTTLE = 'THROTTLE',
  CAPACITY = 'CAPACITY',
  LATENCY = 'LATENCY',
  REPLICATION_LAG = 'REPLICATION_LAG',
  STREAM_LAG = 'STREAM_LAG',
  SYSTEM_ERROR = 'SYSTEM_ERROR',
  DAX_CACHE = 'DAX_CACHE',
  HOT_PARTITION = 'HOT_PARTITION',
}

export enum AlertSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical',
}

export enum AlertOperator {
  GT = 'gt',
  GTE = 'gte',
  LT = 'lt',
  LTE = 'lte',
  EQ = 'eq',
  NEQ = 'neq',
}

export interface DynamoDBAlertRuleProps {
  id: string;
  name: string;
  description?: string;
  tableId: string;
  ruleType: AlertRuleType;
  metricName: string;
  operator: AlertOperator;
  threshold: number;
  durationSeconds: number;
  state: AlertRuleState;
  lastEvaluatedAt?: Date;
  lastTriggeredAt?: Date;
  evaluationCount: number;
  triggerCount: number;
  enabled: boolean;
  severity: AlertSeverity;
  notificationChannels: Record<string, unknown>[];
  labels: Record<string, string>;
  annotations: Record<string, string>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class DynamoDBAlertRule {
  private domainEvents: unknown[] = [];

  readonly id: string;
  readonly organizationId: string;
  readonly workspaceId?: string;
  readonly tenantId?: string;
  readonly tableId: string;
  readonly createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  name: string;
  description?: string;
  ruleType: AlertRuleType;
  metricName: string;
  operator: AlertOperator;
  threshold: number;
  durationSeconds: number;
  state: AlertRuleState;
  lastEvaluatedAt?: Date;
  lastTriggeredAt?: Date;
  evaluationCount: number;
  triggerCount: number;
  enabled: boolean;
  severity: AlertSeverity;
  notificationChannels: Record<string, unknown>[];
  labels: Record<string, string>;
  annotations: Record<string, string>;

  private constructor(props: DynamoDBAlertRuleProps) {
    Object.assign(this, props);
  }

  static create(props: Omit<DynamoDBAlertRuleProps, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'state' | 'evaluationCount' | 'triggerCount'>): DynamoDBAlertRule {
    return new DynamoDBAlertRule({
      ...props,
      id: crypto.randomUUID(),
      state: AlertRuleState.OK,
      evaluationCount: 0,
      triggerCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static reconstitute(props: DynamoDBAlertRuleProps): DynamoDBAlertRule {
    return new DynamoDBAlertRule(props);
  }

  evaluate(value: number): boolean {
    this.lastEvaluatedAt = new Date();
    this.evaluationCount++;
    this.updatedAt = new Date();

    let breached = false;
    switch (this.operator) {
      case AlertOperator.GT: breached = value > this.threshold; break;
      case AlertOperator.GTE: breached = value >= this.threshold; break;
      case AlertOperator.LT: breached = value < this.threshold; break;
      case AlertOperator.LTE: breached = value <= this.threshold; break;
      case AlertOperator.EQ: breached = value === this.threshold; break;
      case AlertOperator.NEQ: breached = value !== this.threshold; break;
    }

    if (breached && this.state === AlertRuleState.OK) {
      this.state = AlertRuleState.FIRING;
      this.lastTriggeredAt = new Date();
      this.triggerCount++;
      this.addDomainEvent({
        eventName: 'DynamoDBAlertFiring',
        ruleId: this.id,
        tableId: this.tableId,
        organizationId: this.organizationId,
        metricName: this.metricName,
        value,
        threshold: this.threshold,
        severity: this.severity,
      });
    } else if (!breached && this.state === AlertRuleState.FIRING) {
      this.state = AlertRuleState.RESOLVED;
      this.addDomainEvent({
        eventName: 'DynamoDBAlertResolved',
        ruleId: this.id,
        tableId: this.tableId,
        organizationId: this.organizationId,
        metricName: this.metricName,
      });
    } else if (!breached && this.state === AlertRuleState.RESOLVED) {
      this.state = AlertRuleState.OK;
    }

    return breached;
  }

  private addDomainEvent(event: unknown): void {
    this.domainEvents.push(event);
  }

  getDomainEvents(): unknown[] {
    return [...this.domainEvents];
  }

  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}
