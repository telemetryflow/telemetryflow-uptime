export class CollectDynamoDBMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly region: string,
    public readonly tableNames?: string[],
    public readonly accessKeyId?: string,
    public readonly secretAccessKey?: string,
    public readonly roleArn?: string,
  ) {}
}
