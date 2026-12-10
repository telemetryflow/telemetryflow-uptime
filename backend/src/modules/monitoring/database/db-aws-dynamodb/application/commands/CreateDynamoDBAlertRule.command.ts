export class CreateDynamoDBAlertRuleCommand {
  constructor(
    public readonly name: string,
    public readonly description: string | undefined,
    public readonly tableId: string,
    public readonly ruleType: string,
    public readonly metricName: string,
    public readonly operator: string,
    public readonly threshold: number,
    public readonly durationSeconds: number,
    public readonly severity: string,
    public readonly notificationChannels: Record<string, unknown>[],
    public readonly labels: Record<string, string>,
    public readonly annotations: Record<string, string>,
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly tenantId: string | undefined,
  ) {}
}
