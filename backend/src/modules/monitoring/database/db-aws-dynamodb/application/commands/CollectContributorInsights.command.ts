export class CollectContributorInsightsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly region: string,
    public readonly tableName: string,
    public readonly accessKeyId?: string,
    public readonly secretAccessKey?: string,
    public readonly roleArn?: string,
  ) {}
}
