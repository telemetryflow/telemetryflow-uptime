export class CollectDAXMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly region: string,
    public readonly clusterName?: string,
    public readonly accessKeyId?: string,
    public readonly secretAccessKey?: string,
    public readonly roleArn?: string,
  ) {}
}
