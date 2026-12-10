export class MonitoringRuleTriggeredEvent {
  constructor(
    public readonly ruleId: string,
    public readonly instanceId: string,
    public readonly metricName: string,
    public readonly currentValue: number,
    public readonly threshold: number,
    public readonly severity: string,
    public readonly organizationId: string,
  ) {}
}
