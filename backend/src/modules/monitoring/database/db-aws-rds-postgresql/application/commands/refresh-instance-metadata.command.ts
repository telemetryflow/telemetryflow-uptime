export class RefreshInstanceMetadataCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
