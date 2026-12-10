export class BulkOperateDevicesCommand {
  constructor(
    public readonly ids: string[],
    public readonly organizationId: string,
    public readonly operation: 'delete' | 'maintenance' | 'resume',
  ) {}
}
