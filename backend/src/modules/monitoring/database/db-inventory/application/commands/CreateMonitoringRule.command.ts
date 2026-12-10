export class CreateMonitoringRuleCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricName: string,
    public readonly operator: string,
    public readonly threshold: number,
    public readonly durationSeconds?: number,
    public readonly severity?: string,
    public readonly notificationChannelIds?: string[],
    public readonly cooldownSeconds?: number,
    public readonly description?: string,
  ) {}
}
