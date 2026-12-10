export class UpdateMonitoringRuleCommand {
  constructor(
    public readonly ruleId: string,
    public readonly metricName?: string,
    public readonly operator?: string,
    public readonly threshold?: number,
    public readonly durationSeconds?: number,
    public readonly severity?: string,
    public readonly enabled?: boolean,
    public readonly notificationChannelIds?: string[],
  ) {}
}
