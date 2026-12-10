export class BulkOperateInstancesCommand {
  constructor(
    public readonly operation: string,
    public readonly instanceIds: string[],
    public readonly organizationId: string,
    public readonly payload: Record<string, unknown>,
  ) {}
}
