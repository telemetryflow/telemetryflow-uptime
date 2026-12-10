import { RuleOperator, RuleSeverity } from '../value-objects';

export class MonitoringRule {
  id: string;
  organizationId: string;
  instanceId: string;
  metricName: string;
  operator: RuleOperator;
  threshold: number;
  durationSeconds: number;
  severity: RuleSeverity;
  enabled: boolean;
  notificationChannelIds: string[];
  createdAt: Date;
  updatedAt: Date;

  constructor(props: Partial<MonitoringRule> & { id: string; instanceId: string; metricName: string }) {
    Object.assign(this, props);
    this.enabled = props.enabled ?? false;
    this.durationSeconds = props.durationSeconds ?? 0;
    this.notificationChannelIds = props.notificationChannelIds ?? [];
  }

  evaluate(currentValue: number): boolean {
    switch (this.operator) {
      case RuleOperator.GT: return currentValue > this.threshold;
      case RuleOperator.GTE: return currentValue >= this.threshold;
      case RuleOperator.LT: return currentValue < this.threshold;
      case RuleOperator.LTE: return currentValue <= this.threshold;
      case RuleOperator.EQ: return currentValue === this.threshold;
      default: return false;
    }
  }

  enable(): void { this.enabled = true; this.updatedAt = new Date(); }
  disable(): void { this.enabled = false; this.updatedAt = new Date(); }
}
