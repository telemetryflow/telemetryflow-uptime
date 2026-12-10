export class UpdateMonitoringRuleCommand {
  constructor(
    public readonly ruleId: string,
    public readonly organizationId: string,
    public readonly metric?: string,
    public readonly operator?: string,
    public readonly threshold?: number,
    public readonly severity?: string,
    public readonly enabled?: boolean,
  ) {}
}
