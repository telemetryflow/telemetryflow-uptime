import { RuleOperator, RuleSeverity } from "../value-objects";

export interface MonitoringRuleProps {
  id: string;
  instanceId: string;
  metricName: string;
  operator: RuleOperator;
  threshold: number;
  durationSeconds: number;
  severity: RuleSeverity;
  enabled: boolean;
  notificationChannelIds: string[];
  cooldownSeconds: number;
  description?: string;
  lastTriggeredAt?: Date;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class MonitoringRule {
  constructor(private props: MonitoringRuleProps) {}

  get id() {
    return this.props.id;
  }
  get instanceId() {
    return this.props.instanceId;
  }
  get metricName() {
    return this.props.metricName;
  }
  get operator() {
    return this.props.operator;
  }
  get threshold() {
    return this.props.threshold;
  }
  get durationSeconds() {
    return this.props.durationSeconds;
  }
  get severity() {
    return this.props.severity;
  }
  get enabled() {
    return this.props.enabled;
  }
  get notificationChannelIds() {
    return this.props.notificationChannelIds;
  }
  get cooldownSeconds() {
    return this.props.cooldownSeconds;
  }
  get description() {
    return this.props.description;
  }
  get lastTriggeredAt() {
    return this.props.lastTriggeredAt;
  }
  get organizationId() {
    return this.props.organizationId;
  }

  getProps() {
    return { ...this.props };
  }

  enable(): void {
    this.props.enabled = true;
  }

  disable(): void {
    this.props.enabled = false;
  }

  isInCooldown(): boolean {
    if (!this.props.lastTriggeredAt) return false;
    return (
      Date.now() - this.props.lastTriggeredAt.getTime() <
      this.props.cooldownSeconds * 1000
    );
  }

  evaluate(currentValue: number): boolean {
    const { operator, threshold } = this.props;
    switch (operator) {
      case "gt":
        return currentValue > threshold;
      case "gte":
        return currentValue >= threshold;
      case "lt":
        return currentValue < threshold;
      case "lte":
        return currentValue <= threshold;
      case "eq":
        return currentValue === threshold;
      case "neq":
        return currentValue !== threshold;
      default:
        return false;
    }
  }

  update(partial: Partial<MonitoringRuleProps>): void {
    Object.assign(this.props, partial);
  }

  static create(props: MonitoringRuleProps): MonitoringRule {
    return new MonitoringRule(props);
  }
}
