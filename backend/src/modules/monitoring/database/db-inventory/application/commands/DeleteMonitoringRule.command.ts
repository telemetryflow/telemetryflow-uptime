export class DeleteMonitoringRuleCommand {
  constructor(
    public readonly ruleId: string,
    public readonly organizationId: string,
  ) {}
}
