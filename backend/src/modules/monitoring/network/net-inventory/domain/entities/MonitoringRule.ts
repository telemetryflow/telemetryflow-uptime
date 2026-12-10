import { v4 as uuidv4 } from 'uuid';

export interface MonitoringRuleProps {
  id: string;
  deviceId: string;
  metric: string;
  operator: string;
  threshold: number;
  severity: string;
  enabled: boolean;
}

export class MonitoringRule {
  readonly id: string;
  readonly deviceId: string;
  readonly metric: string;
  readonly operator: string;
  readonly threshold: number;
  readonly severity: string;
  readonly enabled: boolean;

  private constructor(props: MonitoringRuleProps) {
    this.id = props.id;
    this.deviceId = props.deviceId;
    this.metric = props.metric;
    this.operator = props.operator;
    this.threshold = props.threshold;
    this.severity = props.severity;
    this.enabled = props.enabled;
  }

  static create(props: MonitoringRuleProps): MonitoringRule {
    return new MonitoringRule(props);
  }

  static new(deviceId: string, metric: string, operator: string, threshold: number, severity: string): MonitoringRule {
    return new MonitoringRule({ id: uuidv4(), deviceId, metric, operator, threshold, severity, enabled: true });
  }
}
