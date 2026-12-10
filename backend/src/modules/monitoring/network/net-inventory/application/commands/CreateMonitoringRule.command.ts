export class CreateMonitoringRuleCommand {
  constructor(
    public readonly deviceId: string,
    public readonly organizationId: string,
    public readonly metric: string,
    public readonly operator: string,
    public readonly threshold: number,
    public readonly severity: string,
  ) {}
}
